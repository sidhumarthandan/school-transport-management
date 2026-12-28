import { Injectable, Logger } from '@nestjs/common';
import jwt from 'jsonwebtoken';
import { FCM_CONFIG, NOTIFICATION_SEVERITIES } from '../constants/domain.constants';
import { PushDispatchPayload, PushDispatchResult } from './notifications.types';

interface FcmServiceAccount {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

@Injectable()
export class FcmPushProvider {
  private readonly logger = new Logger(FcmPushProvider.name);
  private cachedAccessToken: { token: string; expiresAtMs: number } | null = null;

  private getCredentials(): FcmServiceAccount | null {
    const projectId = process.env.FCM_PROJECT_ID?.trim() || '';
    const clientEmail = process.env.FCM_CLIENT_EMAIL?.trim() || '';
    const rawKey = process.env.FCM_PRIVATE_KEY?.trim() || '';
    if (!projectId || !clientEmail || !rawKey) {
      return null;
    }

    return {
      projectId,
      clientEmail,
      privateKey: rawKey.replace(/\\n/g, '\n'),
    };
  }

  isConfigured(): boolean {
    return this.getCredentials() !== null;
  }

  private async getAccessToken(creds: FcmServiceAccount): Promise<string> {
    const now = Date.now();
    if (this.cachedAccessToken && this.cachedAccessToken.expiresAtMs - 60_000 > now) {
      return this.cachedAccessToken.token;
    }

    const iat = Math.floor(now / 1000);
    const assertion = jwt.sign(
      {
        iss: creds.clientEmail,
        scope: FCM_CONFIG.MESSAGING_SCOPE,
        aud: FCM_CONFIG.OAUTH_TOKEN_URL,
        iat,
        exp: iat + 3600,
      },
      creds.privateKey,
      { algorithm: 'RS256' }
    );

    const body = new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    });

    const response = await fetch(FCM_CONFIG.OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    const json = (await response.json()) as {
      access_token?: string;
      expires_in?: number;
      error_description?: string;
    };

    if (!response.ok || !json.access_token) {
      throw new Error(json.error_description || 'Failed to obtain FCM OAuth access token');
    }

    const expiresInMs = Number(json.expires_in || 3600) * 1000;
    this.cachedAccessToken = {
      token: json.access_token,
      expiresAtMs: now + expiresInMs,
    };
    return json.access_token;
  }

  async sendPush(payload: PushDispatchPayload): Promise<PushDispatchResult> {
    const creds = this.getCredentials();
    if (!creds) {
      this.logger.log(
        `[DEV PUSH PREVIEW] (${payload.category}/${payload.severity}) "${payload.title}" -> token=${payload.token.slice(0, 14)}...`
      );
      return { status: 'skipped_unconfigured' };
    }

    try {
      const accessToken = await this.getAccessToken(creds);
      const isUrgent =
        payload.severity === NOTIFICATION_SEVERITIES.CRITICAL ||
        payload.category === 'boarding' ||
        payload.category === 'emergency';

      const fcmBody = {
        message: {
          token: payload.token,
          notification: {
            title: payload.title,
            body: payload.body,
          },
          data: payload.data || {},
          android: {
            priority: isUrgent ? 'HIGH' : 'NORMAL',
            ttl: FCM_CONFIG.DEFAULT_TTL_SECONDS,
            notification: {
              channel_id: isUrgent
                ? FCM_CONFIG.HIGH_PRIORITY_CHANNEL_ID
                : FCM_CONFIG.DEFAULT_CHANNEL_ID,
            },
          },
        },
      };

      const res = await fetch(FCM_CONFIG.MESSAGES_ENDPOINT(creds.projectId), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(fcmBody),
      });

      const data = (await res.json().catch(() => ({}))) as {
        name?: string;
        error?: { message?: string; details?: Array<{ errorCode?: string }> };
      };

      if (!res.ok) {
        const fcmErrorCode = data.error?.details?.[0]?.errorCode || '';
        const unregisteredToken =
          fcmErrorCode === 'UNREGISTERED' || fcmErrorCode === 'INVALID_ARGUMENT';
        return {
          status: 'failed',
          errorMessage: (data.error?.message || `FCM HTTP ${res.status}`).slice(0, 250),
          unregisteredToken,
        };
      }

      return {
        status: 'sent',
        providerMessageId: data.name,
      };
    } catch (err) {
      return {
        status: 'failed',
        errorMessage: (err instanceof Error ? err.message : 'FCM push failed').slice(0, 250),
      };
    }
  }
}

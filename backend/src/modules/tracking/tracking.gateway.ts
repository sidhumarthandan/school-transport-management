import { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
} from '@nestjs/websockets';
import { IncomingMessage } from 'http';
import { WebSocket } from 'ws';
import { z } from 'zod';
import { API_MESSAGES, WS_ROUTES } from '../../common/constants/api.constants';
import {
  SECURITY_CONFIG,
  TRACKING_CONFIG,
  USER_ROLES,
  WS_CLOSE_CODES,
  WS_EVENTS,
} from '../../common/constants/domain.constants';
import { AuthTokenPayload } from '../../common/types/auth.types';
import { TrackingBroadcastPayload, TrackingService } from './tracking.service';

interface ClientSubscription {
  childId: number;
  tripId: number | null;
  lastSignature: string;
  lastNextStopName: string | null;
}

interface AuthenticatedSocket extends WebSocket {
  user?: AuthTokenPayload;
  subscriptions?: Map<number, ClientSubscription>;
}

const subscribeMessageSchema = z.object({
  type: z.enum([WS_EVENTS.SUBSCRIBE_CHILD_TRIP, WS_EVENTS.UNSUBSCRIBE_CHILD_TRIP]),
  childId: z.coerce.number().int().positive(),
});

@WebSocketGateway({ path: WS_ROUTES.TRACKING })
export class TrackingGateway
  implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy
{
  private readonly activeClients = new Set<AuthenticatedSocket>();
  private syncTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly trackingService: TrackingService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService
  ) {}

  private extractToken(req?: IncomingMessage): string | null {
    if (!req) return null;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      return authHeader.slice('Bearer '.length).trim();
    }

    try {
      const url = new URL(req.url || '', 'http://localhost');
      return url.searchParams.get('token');
    } catch {
      return null;
    }
  }

  private sendSocketJson(ws: WebSocket, event: string, data: unknown): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ event, data }));
    }
  }

  private buildTrackingSignature(
    snapshot: Awaited<ReturnType<TrackingService['getChildTrackingData']>>
  ): string {
    return [
      snapshot.tripId,
      snapshot.gpsStatus,
      snapshot.busLocation?.latitude,
      snapshot.busLocation?.longitude,
      snapshot.etaMinutes,
      snapshot.progressPercent,
      snapshot.nextStopName,
    ].join('|');
  }

  async handleConnection(client: AuthenticatedSocket, req: IncomingMessage): Promise<void> {
    const token = this.extractToken(req);
    if (!token) {
      client.close(WS_CLOSE_CODES.UNAUTHORIZED, API_MESSAGES.WS_AUTH_REQUIRED);
      return;
    }

    const secret =
      this.configService.get<string>('JWT_SECRET') || SECURITY_CONFIG.DEV_JWT_FALLBACK;

    try {
      const decoded = await this.jwtService.verifyAsync<AuthTokenPayload>(token, { secret });
      if (!decoded.roles?.includes(USER_ROLES.PARENT)) {
        client.close(WS_CLOSE_CODES.FORBIDDEN, API_MESSAGES.WS_FORBIDDEN);
        return;
      }

      client.user = decoded;
      client.subscriptions = new Map();
      this.activeClients.add(client);

      if (!this.syncTimer) {
        this.syncTimer = setInterval(() => {
          void this.syncSubscribedClients();
        }, TRACKING_CONFIG.WS_SYNC_INTERVAL_MS);
      }
    } catch {
      client.close(WS_CLOSE_CODES.UNAUTHORIZED, API_MESSAGES.WS_AUTH_REQUIRED);
      return;
    }

    client.on('message', (raw) => {
      void this.handleRawMessage(client, raw.toString());
    });
  }

  handleDisconnect(client: AuthenticatedSocket): void {
    this.activeClients.delete(client);
    if (this.activeClients.size === 0 && this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  onModuleDestroy(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
    this.activeClients.clear();
  }

  private async handleRawMessage(client: AuthenticatedSocket, raw: string): Promise<void> {
    try {
      const parsedJson = JSON.parse(raw);
      const parsed = subscribeMessageSchema.safeParse(parsedJson);
      if (!parsed.success || !client.user || !client.subscriptions) {
        this.sendSocketJson(client, WS_EVENTS.ERROR, {
          message: API_MESSAGES.WS_INVALID_MESSAGE,
        });
        return;
      }

      const { type, childId } = parsed.data;

      if (type === WS_EVENTS.UNSUBSCRIBE_CHILD_TRIP) {
        client.subscriptions.delete(childId);
        this.sendSocketJson(client, WS_EVENTS.UNSUBSCRIBED, {
          childId,
          message: API_MESSAGES.WS_UNSUBSCRIBED,
        });
        return;
      }

      const access = await this.trackingService.verifyParentChildAccess(
        client.user.userId,
        client.user.schoolId,
        childId
      );
      const snapshot = await this.trackingService.getChildTrackingData(
        client.user.userId,
        client.user.schoolId,
        childId
      );

      client.subscriptions.set(childId, {
        childId,
        tripId: access.tripId,
        lastSignature: this.buildTrackingSignature(snapshot),
        lastNextStopName: snapshot.nextStopName,
      });

      this.sendSocketJson(client, WS_EVENTS.SUBSCRIBED, {
        childId,
        tripId: access.tripId,
        message: API_MESSAGES.WS_SUBSCRIBED,
      });
    } catch (err) {
      this.sendSocketJson(client, WS_EVENTS.ERROR, {
        message: err instanceof Error ? err.message : API_MESSAGES.WS_INVALID_MESSAGE,
      });
    }
  }

  private async syncSubscribedClients(): Promise<void> {
    if (this.activeClients.size === 0) return;

    for (const client of this.activeClients) {
      if (client.readyState !== WebSocket.OPEN || !client.user || !client.subscriptions?.size) {
        continue;
      }

      for (const [childId, sub] of client.subscriptions.entries()) {
        try {
          const snapshot = await this.trackingService.getChildTrackingData(
            client.user.userId,
            client.user.schoolId,
            childId
          );
          const signature = this.buildTrackingSignature(snapshot);
          if (signature === sub.lastSignature) continue;

          if (
            sub.lastNextStopName &&
            snapshot.nextStopName &&
            sub.lastNextStopName !== snapshot.nextStopName
          ) {
            this.sendSocketJson(client, WS_EVENTS.BUS_STOP_ARRIVED, {
              tripId: snapshot.tripId,
              stopName: sub.lastNextStopName,
              nextStopId: snapshot.nextStopId,
              nextStopName: snapshot.nextStopName,
              actualTime: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
            });
          }

          if (snapshot.busLocation) {
            this.sendSocketJson(client, WS_EVENTS.BUS_LOCATION_UPDATE, {
              tripId: snapshot.tripId,
              latitude: snapshot.busLocation.latitude,
              longitude: snapshot.busLocation.longitude,
              speedKmph: snapshot.busLocation.speedKmph,
              heading: snapshot.busLocation.heading,
              etaMinutes: snapshot.etaMinutes,
              progressPercent: snapshot.progressPercent,
              gpsStatus: snapshot.gpsStatus,
              timestamp: snapshot.lastGpsAt || new Date().toISOString(),
            });
          }

          sub.tripId = snapshot.tripId;
          sub.lastSignature = signature;
          sub.lastNextStopName = snapshot.nextStopName;
        } catch {
          // Ignore transient polling failures
        }
      }
    }
  }

  broadcastTrackingUpdate(payload: TrackingBroadcastPayload): void {
    for (const client of this.activeClients) {
      if (client.readyState !== WebSocket.OPEN || !client.subscriptions) continue;

      for (const sub of client.subscriptions.values()) {
        if (sub.tripId !== payload.tripId) continue;

        this.sendSocketJson(client, WS_EVENTS.BUS_LOCATION_UPDATE, payload.locationUpdate);
        if (payload.stopArrived) {
          this.sendSocketJson(client, WS_EVENTS.BUS_STOP_ARRIVED, payload.stopArrived);
          sub.lastNextStopName = payload.stopArrived.nextStopName;
        }
      }
    }
  }
}

import { Logger, OnModuleDestroy } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketGateway,
} from '@nestjs/websockets';
import { IncomingMessage } from 'http';
import jwt from 'jsonwebtoken';
import { WebSocket } from 'ws';
import { z } from 'zod';
import { getJwtSecret } from '../common/guards/jwt-auth.guard';
import { AuthTokenPayload } from '../common/types/auth.types';
import { PARENT_API_MESSAGES, WS_ROUTES } from '../constants/api.constants';
import {
  TRACKING_CONFIG,
  TRIP_STATUSES,
  USER_ROLES,
  WS_CLOSE_CODES,
  WS_EVENTS,
} from '../constants/domain.constants';
import { TrackingBroadcastPayload, TrackingService } from './tracking.service';

interface ClientSubscription {
  childId: number;
  tripId: number | null;
  lastSignature: string;
  lastNextStopName: string | null;
  lastTripStatus: string | null;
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
  private readonly logger = new Logger(TrackingGateway.name);
  private readonly activeClients = new Set<AuthenticatedSocket>();
  private syncTimer: NodeJS.Timeout | null = null;

  constructor(private readonly trackingService: TrackingService) {}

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
      snapshot.tripStatus,
      snapshot.gpsStatus,
      snapshot.busLocation?.latitude,
      snapshot.busLocation?.longitude,
      snapshot.etaMinutes,
      snapshot.progressPercent,
      snapshot.nextStopName,
    ].join('|');
  }

  handleConnection(client: AuthenticatedSocket, req: IncomingMessage): void {
    const token = this.extractToken(req);
    if (!token) {
      client.close(WS_CLOSE_CODES.UNAUTHORIZED, PARENT_API_MESSAGES.WS_AUTH_REQUIRED);
      return;
    }

    try {
      const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
      if (decoded?.role !== USER_ROLES.PARENT) {
        client.close(WS_CLOSE_CODES.FORBIDDEN, PARENT_API_MESSAGES.WS_FORBIDDEN);
        return;
      }
      if (decoded.mustChangePassword) {
        client.close(
          WS_CLOSE_CODES.FORBIDDEN,
          PARENT_API_MESSAGES.WS_PASSWORD_CHANGE_REQUIRED
        );
        return;
      }

      client.user = decoded;
      client.subscriptions = new Map();
      this.activeClients.add(client);
      this.logger.log(`Parent WS connected userId=${decoded.userId}`);

      if (!this.syncTimer) {
        this.syncTimer = setInterval(() => {
          void this.syncSubscribedClients();
        }, TRACKING_CONFIG.WS_SYNC_INTERVAL_MS);
      }
    } catch {
      client.close(WS_CLOSE_CODES.UNAUTHORIZED, PARENT_API_MESSAGES.WS_AUTH_REQUIRED);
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
          message: PARENT_API_MESSAGES.WS_INVALID_MESSAGE,
        });
        return;
      }

      const { type, childId } = parsed.data;

      if (type === WS_EVENTS.UNSUBSCRIBE_CHILD_TRIP) {
        client.subscriptions.delete(childId);
        this.sendSocketJson(client, WS_EVENTS.UNSUBSCRIBED, {
          childId,
          message: PARENT_API_MESSAGES.WS_UNSUBSCRIBED,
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
        lastTripStatus: snapshot.tripStatus,
      });

      this.sendSocketJson(client, WS_EVENTS.SUBSCRIBED, {
        childId,
        tripId: access.tripId,
        message: PARENT_API_MESSAGES.WS_SUBSCRIBED,
      });
      this.logger.log(
        `Parent WS subscribed userId=${client.user.userId} childId=${childId} tripId=${access.tripId}`
      );
    } catch (err) {
      this.sendSocketJson(client, WS_EVENTS.ERROR, {
        message: err instanceof Error ? err.message : PARENT_API_MESSAGES.WS_INVALID_MESSAGE,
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

          const reachedFinalStop =
            snapshot.tripStatus === TRIP_STATUSES.COMPLETED &&
            sub.lastTripStatus !== TRIP_STATUSES.COMPLETED &&
            sub.lastNextStopName;
          const advancedStop =
            sub.lastNextStopName &&
            snapshot.nextStopName &&
            sub.lastNextStopName !== snapshot.nextStopName;

          if (advancedStop || reachedFinalStop) {
            this.sendSocketJson(client, WS_EVENTS.BUS_STOP_ARRIVED, {
              tripId: snapshot.tripId,
              stopName: sub.lastNextStopName,
              nextStopId: reachedFinalStop ? null : snapshot.nextStopId,
              nextStopName: reachedFinalStop ? null : snapshot.nextStopName,
              actualTime: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
            });
          }

          if (snapshot.tripStatus && snapshot.tripStatus !== sub.lastTripStatus) {
            this.sendSocketJson(client, WS_EVENTS.TRIP_STATUS_CHANGED, {
              tripId: snapshot.tripId,
              status: snapshot.tripStatus,
              delayMinutes: snapshot.delayMinutes,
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
              nextStopName: snapshot.nextStopName,
              tripStatus: snapshot.tripStatus,
              gpsStatus: snapshot.gpsStatus,
              timestamp: snapshot.lastGpsAt || new Date().toISOString(),
            });
          }

          sub.tripId = snapshot.tripId;
          sub.lastSignature = signature;
          sub.lastNextStopName = snapshot.nextStopName;
          sub.lastTripStatus = snapshot.tripStatus;
        } catch {
          // Ignore transient sync failures on individual client ticks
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

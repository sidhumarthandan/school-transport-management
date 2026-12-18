import { IncomingMessage, Server } from 'http';
import jwt from 'jsonwebtoken';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { PARENT_API_MESSAGES, WS_ROUTES } from '../constants/api.constants';
import {
  TRACKING_CONFIG,
  USER_ROLES,
  WS_CLOSE_CODES,
  WS_EVENTS,
} from '../constants/domain.constants';
import {
  getChildTrackingData,
  TrackingBroadcastPayload,
  verifyParentChildAccess,
} from '../services/tracking.service';
import { AuthTokenPayload } from '../types';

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

const activeClients = new Set<AuthenticatedSocket>();
let syncTimer: NodeJS.Timeout | null = null;

function getJwtSecret(): string {
  return process.env.JWT_SECRET || 'school-transport-dev-jwt-secret-change-in-prod';
}

function extractToken(req: IncomingMessage): string | null {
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

function sendSocketJson(ws: WebSocket, event: string, data: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ event, data }));
  }
}

function buildTrackingSignature(snapshot: Awaited<ReturnType<typeof getChildTrackingData>>): string {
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

async function syncSubscribedClients(): Promise<void> {
  if (activeClients.size === 0) return;

  for (const client of activeClients) {
    if (client.readyState !== WebSocket.OPEN || !client.user || !client.subscriptions?.size) {
      continue;
    }

    for (const [childId, sub] of client.subscriptions.entries()) {
      try {
        const snapshot = await getChildTrackingData(
          client.user.userId,
          client.user.schoolId,
          childId
        );
        const signature = buildTrackingSignature(snapshot);
        if (signature === sub.lastSignature) continue;

        if (
          sub.lastNextStopName &&
          snapshot.nextStopName &&
          sub.lastNextStopName !== snapshot.nextStopName
        ) {
          sendSocketJson(client, WS_EVENTS.BUS_STOP_ARRIVED, {
            tripId: snapshot.tripId,
            stopName: sub.lastNextStopName,
            nextStopId: snapshot.nextStopId,
            nextStopName: snapshot.nextStopName,
            actualTime: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          });
        }

        if (snapshot.busLocation) {
          sendSocketJson(client, WS_EVENTS.BUS_LOCATION_UPDATE, {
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
        // Ignore transient sync failures on individual client ticks
      }
    }
  }
}

/**
 * Broadcasts an in-process GPS/stop-arrival update immediately to subscribed Parent sockets.
 */
export function broadcastTrackingUpdate(payload: TrackingBroadcastPayload): void {
  for (const client of activeClients) {
    if (client.readyState !== WebSocket.OPEN || !client.subscriptions) continue;

    for (const sub of client.subscriptions.values()) {
      if (sub.tripId !== payload.tripId) continue;

      sendSocketJson(client, WS_EVENTS.BUS_LOCATION_UPDATE, payload.locationUpdate);
      if (payload.stopArrived) {
        sendSocketJson(client, WS_EVENTS.BUS_STOP_ARRIVED, payload.stopArrived);
        sub.lastNextStopName = payload.stopArrived.nextStopName;
      }
    }
  }
}

/**
 * Attaches the authenticated Parent live tracking WebSocket server at /ws/tracking.
 */
export function initTrackingWebSocket(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: WS_ROUTES.TRACKING });

  wss.on('connection', (ws: AuthenticatedSocket, req: IncomingMessage) => {
    const token = extractToken(req);
    if (!token) {
      ws.close(WS_CLOSE_CODES.UNAUTHORIZED, PARENT_API_MESSAGES.WS_AUTH_REQUIRED);
      return;
    }

    try {
      const decoded = jwt.verify(token, getJwtSecret()) as AuthTokenPayload;
      if (!decoded.roles?.includes(USER_ROLES.PARENT)) {
        ws.close(WS_CLOSE_CODES.FORBIDDEN, PARENT_API_MESSAGES.WS_FORBIDDEN);
        return;
      }

      ws.user = decoded;
      ws.subscriptions = new Map();
      activeClients.add(ws);

      if (!syncTimer) {
        syncTimer = setInterval(() => {
          void syncSubscribedClients();
        }, TRACKING_CONFIG.WS_SYNC_INTERVAL_MS);
      }
    } catch {
      ws.close(WS_CLOSE_CODES.UNAUTHORIZED, PARENT_API_MESSAGES.WS_AUTH_REQUIRED);
      return;
    }

    ws.on('message', async (raw) => {
      try {
        const parsedJson = JSON.parse(raw.toString());
        const parsed = subscribeMessageSchema.safeParse(parsedJson);
        if (!parsed.success || !ws.user || !ws.subscriptions) {
          sendSocketJson(ws, WS_EVENTS.ERROR, {
            message: PARENT_API_MESSAGES.WS_INVALID_MESSAGE,
          });
          return;
        }

        const { type, childId } = parsed.data;

        if (type === WS_EVENTS.UNSUBSCRIBE_CHILD_TRIP) {
          ws.subscriptions.delete(childId);
          sendSocketJson(ws, WS_EVENTS.UNSUBSCRIBED, {
            childId,
            message: PARENT_API_MESSAGES.WS_UNSUBSCRIBED,
          });
          return;
        }

        const access = await verifyParentChildAccess(ws.user.userId, ws.user.schoolId, childId);
        const snapshot = await getChildTrackingData(ws.user.userId, ws.user.schoolId, childId);

        ws.subscriptions.set(childId, {
          childId,
          tripId: access.tripId,
          lastSignature: buildTrackingSignature(snapshot),
          lastNextStopName: snapshot.nextStopName,
        });

        sendSocketJson(ws, WS_EVENTS.SUBSCRIBED, {
          childId,
          tripId: access.tripId,
          message: PARENT_API_MESSAGES.WS_SUBSCRIBED,
        });
      } catch (err) {
        sendSocketJson(ws, WS_EVENTS.ERROR, {
          message: err instanceof Error ? err.message : PARENT_API_MESSAGES.WS_INVALID_MESSAGE,
        });
      }
    });

    ws.on('close', () => {
      activeClients.delete(ws);
      if (activeClients.size === 0 && syncTimer) {
        clearInterval(syncTimer);
        syncTimer = null;
      }
    });
  });

  return wss;
}

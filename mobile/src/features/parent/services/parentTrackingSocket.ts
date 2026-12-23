import { ENV } from '../../../app/config/env';
import { tokenStorage } from '../../../core/auth/tokenStorage';
import { WS_ENDPOINTS } from '../../../core/constants/apiEndpoints';
import { TRACKING_WS_CONFIG, TRACKING_WS_EVENTS } from '../constants/parentConstants';
import { ConnectivityMode } from '../types/parent.types';

export interface WsBusLocationEvent {
  tripId: number | null;
  latitude: number;
  longitude: number;
  speedKmph: number;
  heading: number;
  etaMinutes: number;
  progressPercent: number;
  nextStopName?: string | null;
  tripStatus?: string | null;
  gpsStatus: ConnectivityMode;
  timestamp: string;
}

export interface WsStopArrivedEvent {
  tripId: number | null;
  stopId?: number;
  stopName: string;
  actualTime: string;
  nextStopId: number | null;
  nextStopName: string | null;
}

export interface WsTripStatusEvent {
  tripId: number | null;
  status: string;
  delayMinutes: number;
}

export interface TrackingSocketCallbacks {
  onConnectionChange?: (connected: boolean) => void;
  onLocationUpdate?: (payload: WsBusLocationEvent) => void;
  onStopArrived?: (payload: WsStopArrivedEvent) => void;
  onTripStatusChanged?: (payload: WsTripStatusEvent) => void;
}

class ParentTrackingSocketClient {
  private socket: WebSocket | null = null;
  private activeChildId: number | null = null;
  private callbacks: TrackingSocketCallbacks = {};
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldReconnect = false;

  async connect(callbacks: TrackingSocketCallbacks): Promise<void> {
    this.callbacks = callbacks;
    this.shouldReconnect = true;

    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const token = await tokenStorage.getToken();
    if (!token || !this.shouldReconnect) return;

    const url = `${ENV.WS_URL}${WS_ENDPOINTS.TRACKING}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(url);
    this.socket = ws;

    ws.onopen = () => {
      this.callbacks.onConnectionChange?.(true);
      if (this.activeChildId !== null) {
        this.sendSubscribe(this.activeChildId);
      }
    };

    ws.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data || '{}')) as {
          event?: string;
          data?: unknown;
        };
        if (parsed.event === TRACKING_WS_EVENTS.BUS_LOCATION_UPDATE && parsed.data) {
          this.callbacks.onLocationUpdate?.(parsed.data as WsBusLocationEvent);
        } else if (parsed.event === TRACKING_WS_EVENTS.BUS_STOP_ARRIVED && parsed.data) {
          this.callbacks.onStopArrived?.(parsed.data as WsStopArrivedEvent);
        } else if (parsed.event === TRACKING_WS_EVENTS.TRIP_STATUS_CHANGED && parsed.data) {
          this.callbacks.onTripStatusChanged?.(parsed.data as WsTripStatusEvent);
        }
      } catch {
        // Ignore malformed socket frames
      }
    };

    ws.onerror = () => {
      this.callbacks.onConnectionChange?.(false);
    };

    ws.onclose = () => {
      if (this.socket === ws) {
        this.socket = null;
      }
      this.callbacks.onConnectionChange?.(false);
      if (this.shouldReconnect) {
        this.scheduleReconnect();
      }
    };
  }

  subscribeChild(childId: number | null): void {
    const previousChildId = this.activeChildId;
    this.activeChildId = childId;

    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return;
    }

    if (previousChildId !== null && previousChildId !== childId) {
      this.socket.send(
        JSON.stringify({
          type: TRACKING_WS_EVENTS.UNSUBSCRIBE_CHILD_TRIP,
          childId: previousChildId,
        })
      );
    }

    if (childId !== null) {
      this.sendSubscribe(childId);
    }
  }

  disconnect(): void {
    this.shouldReconnect = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.callbacks.onConnectionChange?.(false);
  }

  private sendSubscribe(childId: number): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return;
    this.socket.send(
      JSON.stringify({
        type: TRACKING_WS_EVENTS.SUBSCRIBE_CHILD_TRIP,
        childId,
      })
    );
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer || !this.shouldReconnect) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.shouldReconnect) {
        void this.connect(this.callbacks);
      }
    }, TRACKING_WS_CONFIG.RECONNECT_DELAY_MS);
  }
}

export const parentTrackingSocket = new ParentTrackingSocketClient();

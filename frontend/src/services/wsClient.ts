import { API_BASE_URL } from '../lib/api';
import type {
  BallEvent,
  ChatMessage,
  ScoreboardState,
  WsConnectionStatus,
  WsIncomingMessage,
} from '../types/cricket';

export function buildWebSocketUrl(matchId: string, since: number, baseUrl = API_BASE_URL): string {
  const wsBase = baseUrl.replace(/^http/i, 'ws').replace(/\/+$/, '');
  const params = new URLSearchParams({
    matchId,
    since: String(Math.max(0, since)),
  });
  return `${wsBase}/ws?${params.toString()}`;
}

export function getReconnectDelayMs(attempt: number, maxDelayMs = 30000): number {
  return Math.min(1000 * Math.pow(2, attempt), maxDelayMs);
}

export interface WsClientCallbacks {
  onStatusChange: (status: WsConnectionStatus) => void;
  onReplay: (balls: BallEvent[]) => void;
  onBall: (payload: { ball: BallEvent; scoreboard: ScoreboardState }) => void;
  onChat?: (message: ChatMessage) => void;
  onCommentary?: (seq: number, commentary: string) => void;
}

export class MatchWebSocketClient {
  private readonly matchId: string;
  private readonly callbacks: WsClientCallbacks;
  private socket: WebSocket | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private lastSeq: number;
  private intentionallyClosed = false;

  constructor(matchId: string, initialSince: number, callbacks: WsClientCallbacks) {
    this.matchId = matchId;
    this.lastSeq = Math.max(0, initialSince);
    this.callbacks = callbacks;
  }

  public updateLastSeq(seq: number): void {
    if (seq > this.lastSeq) {
      this.lastSeq = seq;
    }
  }

  public connect(): void {
    this.intentionallyClosed = false;
    this.clearReconnectTimer();

    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN ||
        this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    this.callbacks.onStatusChange(this.attempt > 0 ? 'reconnecting' : 'connecting');

    const url = buildWebSocketUrl(this.matchId, this.lastSeq);
    const ws = new WebSocket(url);
    this.socket = ws;

    ws.onopen = () => {
      if (this.socket !== ws) return;
      this.attempt = 0;
      this.callbacks.onStatusChange('live');
    };

    ws.onmessage = (event) => {
      if (this.socket !== ws) return;
      try {
        const msg = JSON.parse(String(event.data)) as WsIncomingMessage;
        if (msg.type === 'replay' && msg.matchId === this.matchId && Array.isArray(msg.payload?.balls)) {
          for (const b of msg.payload.balls) {
            this.updateLastSeq(b.seq);
          }
          this.callbacks.onReplay(msg.payload.balls);
        } else if (msg.type === 'ball' && msg.matchId === this.matchId && msg.payload?.ball) {
          this.updateLastSeq(msg.payload.ball.seq);
          this.callbacks.onBall(msg.payload);
        } else if (msg.type === 'chat' && msg.matchId === this.matchId && msg.data) {
          this.callbacks.onChat?.(msg.data);
        } else if (
          msg.type === 'commentary' &&
          msg.matchId === this.matchId &&
          typeof msg.seq === 'number' &&
          msg.data?.commentary
        ) {
          this.callbacks.onCommentary?.(msg.seq, msg.data.commentary);
        }
      } catch {
        // Ignore malformed WebSocket frames
      }
    };

    ws.onerror = () => {
      // Close handler manages reconnect
    };

    ws.onclose = () => {
      if (this.socket === ws) {
        this.socket = null;
      }
      if (this.intentionallyClosed) {
        this.callbacks.onStatusChange('disconnected');
        return;
      }
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    this.clearReconnectTimer();
    this.callbacks.onStatusChange('reconnecting');
    const delay = getReconnectDelayMs(this.attempt);
    this.attempt += 1;

    this.reconnectTimer = setTimeout(() => {
      if (!this.intentionallyClosed) {
        this.connect();
      }
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  public disconnect(): void {
    this.intentionallyClosed = true;
    this.clearReconnectTimer();
    if (this.socket) {
      const ws = this.socket;
      this.socket = null;
      ws.close();
    }
    this.callbacks.onStatusChange('disconnected');
  }
}

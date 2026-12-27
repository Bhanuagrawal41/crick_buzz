import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { computeScoreboard, type BallEventData } from '../engine/scoreboard.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';

let wssInstance: WebSocketServer | null = null;
const clientRooms = new WeakMap<WebSocket, string>();

export function attachWebSocketServer(httpServer: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  wssInstance = wss;

  wss.on('connection', async (socket: WebSocket, req: IncomingMessage) => {
    const url = new URL(req.url ?? '/ws', 'http://localhost');
    const matchId = url.searchParams.get('matchId');
    if (matchId) {
      clientRooms.set(socket, matchId);
    }

    socket.send(JSON.stringify({ type: 'connected' }));

    try {
      const rawSince = url.searchParams.get('since');

      if (matchId && rawSince !== null) {
        const since = Number(rawSince);
        if (Number.isInteger(since) && since >= 0) {
          const [match, allBalls] = await Promise.all([
            Match.findOne({ matchId }).lean(),
            Ball.find({ matchId }).sort({ seq: 1 }).lean<BallEventData[]>(),
          ]);

          const missedBalls = allBalls.filter((b) => b.seq > since);
          if (socket.readyState === WebSocket.OPEN && missedBalls.length > 0) {
            const teams = match?.teams ?? ['Team A', 'Team B'];
            const scoreboard = computeScoreboard(matchId, teams, allBalls);

            for (const ball of missedBalls) {
              if (socket.readyState !== WebSocket.OPEN) break;
              socket.send(
                JSON.stringify({
                  type: 'ball',
                  matchId,
                  seq: ball.seq,
                  payload: { ball, scoreboard },
                }),
              );
            }
          }
        }
      }
    } catch (error) {
      console.error('[WebSocket] Replay error:', error);
    }

    socket.on('error', (error) => {
      console.error('[WebSocket] Client error:', error.message);
    });
  });

  return wss;
}

export function broadcastToMatch(matchId: string, payload: unknown): void {
  if (!wssInstance) return;
  const message = JSON.stringify(payload);
  for (const client of wssInstance.clients) {
    if (client.readyState !== WebSocket.OPEN) continue;
    const room = clientRooms.get(client);
    // Deliver to clients subscribed to this matchId (or unroomed listeners)
    if (!room || room === matchId) {
      client.send(message);
    }
  }
}

export function broadcastEvent(event: {
  type: string;
  matchId: string;
  seq?: number;
  payload: unknown;
}): void {
  broadcastToMatch(event.matchId, event);
}

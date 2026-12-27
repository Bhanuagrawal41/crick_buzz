import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { Ball } from '../models/Ball.js';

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
          const missedBalls = await Ball.find({ matchId, seq: { $gt: since } })
            .sort({ seq: 1 })
            .lean();

          if (socket.readyState === WebSocket.OPEN) {
            socket.send(
              JSON.stringify({
                type: 'replay',
                matchId,
                payload: { balls: missedBalls },
              }),
            );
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

export function broadcastEvent(event: { type: string; matchId: string; payload: unknown }): void {
  broadcastToMatch(event.matchId, event);
}

import type { IncomingMessage, Server as HttpServer } from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';
import { Ball } from '../models/Ball.js';

let wssInstance: WebSocketServer | null = null;

export function attachWebSocketServer(httpServer: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  wssInstance = wss;

  wss.on('connection', async (socket: WebSocket, req: IncomingMessage) => {
    socket.send(JSON.stringify({ type: 'connected' }));

    try {
      const url = new URL(req.url ?? '/ws', 'http://localhost');
      const matchId = url.searchParams.get('matchId');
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

export function broadcastEvent(event: { type: string; matchId: string; payload: unknown }): void {
  if (!wssInstance) return;
  const message = JSON.stringify(event);
  for (const client of wssInstance.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

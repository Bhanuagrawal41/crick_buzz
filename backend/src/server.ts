import http from 'node:http';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { DEMO_MATCH_ID, simulatorManager } from './engine/simulator.js';
import { generateAndBroadcastCommentary } from './services/commentaryService.js';
import { attachWebSocketServer, broadcastEvent } from './ws/server.js';

const app = createApp();
const server = http.createServer(app);
const wss = attachWebSocketServer(server);

const HOST = '0.0.0.0';

async function start(): Promise<void> {
  const mongoUri = env.MONGODB_URI || env.MONGO_URI;
  if (mongoUri) {
    await connectDB(mongoUri);
    await simulatorManager.start(DEMO_MATCH_ID, {
      intervalMs: 3000,
      onBallPersisted: ({ ball, scoreboard }) => {
        broadcastEvent({
          type: 'ball',
          matchId: DEMO_MATCH_ID,
          seq: ball.seq,
          payload: { ball, scoreboard },
        });
        void generateAndBroadcastCommentary(ball, scoreboard);
      },
    });
  } else {
    console.warn('[MongoDB] MONGODB_URI not set; starting server without database connection.');
  }

  server.listen(env.PORT, HOST, () => {
    console.log(`Krikbuzz Live backend listening on http://${HOST}:${env.PORT}`);
  });
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  simulatorManager.stopAll();
  wss.close();
  server.close(async () => {
    await disconnectDB();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

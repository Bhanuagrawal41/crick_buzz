import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { adminRouter } from './routes/admin.js';
import { askRouter } from './routes/ask.js';
import { authRouter } from './routes/auth.js';
import { ballsRouter } from './routes/balls.js';
import { chatRouter } from './routes/chat.js';
import { healthRouter } from './routes/health.js';
import { leaderboardRouter } from './routes/leaderboard.js';
import { matchesRouter } from './routes/matches.js';
import { predictionsRouter } from './routes/predictions.js';

export function createApp(): express.Express {
  const app = express();

  const allowedOrigins = env.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(
    cors({
      origin: allowedOrigins.length > 0 ? allowedOrigins : true,
      credentials: true,
    }),
  );

  app.use(express.json());

  app.get('/', (_req, res) => {
    res.status(200).json({
      service: 'Krikbuzz Live API',
      status: 'ok',
      health: '/api/health',
    });
  });

  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/balls', ballsRouter);
  app.use('/api/predictions', predictionsRouter);
  app.use('/api/leaderboard', leaderboardRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/ask', askRouter);
  app.use('/api/admin', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

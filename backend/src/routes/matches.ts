import { Router } from 'express';
import { askMatch, askMatchSchema } from '../controllers/askController.js';
import {
  createChatMessage,
  createChatSchema,
  getChatHistory,
} from '../controllers/chatController.js';
import {
  createPrediction,
  createPredictionSchema,
  getMatchLeaderboard,
  getMatchPredictions,
} from '../controllers/predictionController.js';
import { computeScoreboard, type BallEventData } from '../engine/scoreboard.js';
import { simulatorManager } from '../engine/simulator.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validate } from '../middleware/validate.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { generateAndBroadcastCommentary } from '../services/commentaryService.js';
import { broadcastEvent } from '../ws/server.js';

const matchesRouter = Router();

matchesRouter.get('/', async (_req, res, next) => {
  try {
    const matches = await Match.find().sort({ createdAt: -1 }).lean();
    res.status(200).json({ matches });
  } catch (error) {
    next(error);
  }
});

matchesRouter.get('/:matchId', async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      throw new AppError(`Match not found: ${matchId}`, 404);
    }

    const balls = await Ball.find({ matchId }).sort({ seq: 1 }).lean<BallEventData[]>();
    const scoreboard = computeScoreboard(match.matchId, match.teams, balls);

    res.status(200).json({ match, scoreboard });
  } catch (error) {
    next(error);
  }
});

matchesRouter.get('/:matchId/balls', async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const rawSince = req.query.since;
    const filter: { matchId: string; seq?: { $gt: number } } = { matchId };

    if (rawSince !== undefined) {
      const since = Number(rawSince);
      if (!Number.isInteger(since) || since < 0) {
        throw new AppError('Invalid since parameter: must be a non-negative integer', 400);
      }
      filter.seq = { $gt: since };
    }

    const balls = await Ball.find(filter).sort({ seq: 1 }).lean();
    res.status(200).json({ balls });
  } catch (error) {
    next(error);
  }
});

matchesRouter.post(
  '/:matchId/predictions',
  authenticate,
  validate(createPredictionSchema),
  createPrediction,
);

matchesRouter.get('/:matchId/predictions', getMatchPredictions);

matchesRouter.get('/:matchId/leaderboard', getMatchLeaderboard);

matchesRouter.get('/:matchId/chat', getChatHistory);

matchesRouter.post(
  '/:matchId/chat',
  authenticate,
  validate(createChatSchema),
  createChatMessage,
);

matchesRouter.post(
  '/:matchId/ask',
  authenticate,
  validate(askMatchSchema),
  askMatch,
);

matchesRouter.post(
  '/:matchId/simulate',
  authenticate,
  requireRole('admin'),
  async (req, res, next) => {
    try {
      const rawMatchId = req.params.matchId;
      const matchId = Array.isArray(rawMatchId) ? rawMatchId[0] : rawMatchId;
      const sim = await simulatorManager.start(matchId, {
        onBallPersisted: ({ ball, scoreboard }) => {
          broadcastEvent({
            type: 'ball',
            matchId,
            seq: ball.seq,
            payload: { ball, scoreboard },
          });
          void generateAndBroadcastCommentary(ball, scoreboard);
        },
      });
      const result = await sim.stepOnce();
      res.status(200).json({
        matchId,
        running: sim.isRunning(),
        ball: result?.ball ?? null,
        scoreboard: result?.scoreboard ?? sim.getScoreboard(),
      });
    } catch (error) {
      next(error);
    }
  },
);

export { matchesRouter };

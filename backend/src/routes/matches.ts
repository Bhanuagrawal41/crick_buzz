import { Router } from 'express';
import { computeScoreboard, type BallEventData } from '../engine/scoreboard.js';
import { AppError } from '../middleware/errorHandler.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';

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

export { matchesRouter };

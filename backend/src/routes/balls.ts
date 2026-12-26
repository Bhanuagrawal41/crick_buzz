import { Router } from 'express';
import { AppError } from '../middleware/errorHandler.js';
import { Ball } from '../models/Ball.js';

const ballsRouter = Router();

ballsRouter.get('/:matchId', async (req, res, next) => {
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

export { ballsRouter };

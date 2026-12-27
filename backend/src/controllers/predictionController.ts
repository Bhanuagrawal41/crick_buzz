import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/errorHandler.js';
import { Ball } from '../models/Ball.js';
import { Match } from '../models/Match.js';
import { Prediction } from '../models/Prediction.js';
import { verifyToken } from '../utils/jwt.js';

export const createPredictionSchema = z.object({
  innings: z.coerce.number().int().min(1).max(2),
  over: z.coerce.number().int().min(1).max(50),
  bucket: z.enum(['0-5', '6-10', '11+']),
});

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  totalPoints: number;
  correctPredictions: number;
  totalPredictions: number;
}

function getOptionalUserId(req: Request): string | null {
  if (req.user?.userId) return req.user.userId;
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;
  try {
    return verifyToken(token).sub;
  } catch {
    return null;
  }
}

export async function createPrediction(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const matchId = req.params.matchId || req.params.id;
    const { innings, over, bucket } = req.body as z.infer<typeof createPredictionSchema>;

    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      throw new AppError(`Match not found: ${matchId}`, 404);
    }

    if (match.status === 'completed') {
      throw new AppError('Match has already completed', 400);
    }

    if (innings < match.currentInnings) {
      throw new AppError('Predictions for a completed innings are locked', 409);
    }

    const overStarted = await Ball.exists({ matchId, innings, over });
    if (overStarted) {
      throw new AppError(
        `Predictions for innings ${innings}, over ${over} are locked because the over has already started`,
        409,
      );
    }

    const existing = await Prediction.findOne({
      userId: req.user.userId,
      matchId,
      innings,
      over,
    }).lean();

    if (existing) {
      throw new AppError('You have already submitted a prediction for this over', 409);
    }

    const prediction = await Prediction.create({
      userId: req.user.userId,
      matchId,
      innings,
      over,
      bucket,
      points: 0,
      scored: false,
    });

    res.status(201).json({
      prediction: {
        id: String(prediction._id),
        userId: String(prediction.userId),
        matchId: prediction.matchId,
        innings: prediction.innings,
        over: prediction.over,
        bucket: prediction.bucket,
        points: prediction.points,
        scored: prediction.scored,
        actualRuns: prediction.actualRuns,
        actualBucket: prediction.actualBucket,
        createdAt: prediction.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getMatchPredictions(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const matchId = req.params.matchId || req.params.id;
    const userId = getOptionalUserId(req);

    const totalCount = await Prediction.countDocuments({ matchId });

    if (!userId) {
      res.status(200).json({ predictions: [], totalCount });
      return;
    }

    const myPredictions = await Prediction.find({ matchId, userId })
      .sort({ innings: 1, over: 1 })
      .lean();

    res.status(200).json({
      predictions: myPredictions.map((p) => ({
        id: String(p._id),
        userId: String(p.userId),
        matchId: p.matchId,
        innings: p.innings,
        over: p.over,
        bucket: p.bucket,
        points: p.points,
        scored: p.scored,
        actualRuns: p.actualRuns,
        actualBucket: p.actualBucket,
        createdAt: p.createdAt,
      })),
      totalCount,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMatchLeaderboard(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const matchId = req.params.matchId || req.params.id;

    const aggregated = await Prediction.aggregate<{
      _id: unknown;
      name: string;
      totalPoints: number;
      correctPredictions: number;
      totalPredictions: number;
    }>([
      { $match: { matchId } },
      {
        $group: {
          _id: '$userId',
          totalPoints: { $sum: '$points' },
          correctPredictions: {
            $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] },
          },
          totalPredictions: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      {
        $project: {
          _id: 1,
          name: '$user.name',
          totalPoints: 1,
          correctPredictions: 1,
          totalPredictions: 1,
        },
      },
      {
        $sort: {
          totalPoints: -1,
          correctPredictions: -1,
          totalPredictions: 1,
          name: 1,
          _id: 1,
        },
      },
    ]);

    const leaderboard: LeaderboardEntry[] = aggregated.map((entry, index) => ({
      rank: index + 1,
      userId: String(entry._id),
      name: entry.name,
      totalPoints: entry.totalPoints,
      correctPredictions: entry.correctPredictions,
      totalPredictions: entry.totalPredictions,
    }));

    res.status(200).json({ matchId, leaderboard });
  } catch (error) {
    next(error);
  }
}

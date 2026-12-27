import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/errorHandler.js';
import { answerMatchQuestion } from '../services/askService.js';
import { getMatchContext } from '../services/matchContextService.js';

export const askMatchSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, 'Question cannot be empty')
    .max(300, 'Question cannot exceed 300 characters'),
});

export async function askMatch(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const rawMatchId = req.params.matchId ?? req.params.id;
    const matchId = Array.isArray(rawMatchId) ? rawMatchId[0] : rawMatchId;
    const { question } = req.body as z.infer<typeof askMatchSchema>;

    const ctx = await getMatchContext(matchId);
    if (!ctx) {
      throw new AppError(`Match not found: ${matchId}`, 404);
    }

    const result = await answerMatchQuestion(ctx, question);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

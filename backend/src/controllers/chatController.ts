import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/errorHandler.js';
import { Chat } from '../models/Chat.js';
import { Match } from '../models/Match.js';
import { User } from '../models/User.js';
import { moderateChatMessage } from '../services/moderationService.js';
import { chatRateLimiter } from '../services/rateLimiter.js';
import { broadcastToMatch } from '../ws/server.js';

export const createChatSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty')
    .max(500, 'Message cannot exceed 500 characters'),
});

export interface ChatMessageDTO {
  id: string;
  user: {
    name: string;
  };
  text: string;
  createdAt: Date | string;
}

export async function createChatMessage(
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
    const { text } = req.body as z.infer<typeof createChatSchema>;

    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      throw new AppError(`Match not found: ${matchId}`, 404);
    }

    const rate = chatRateLimiter.consume(req.user.userId);
    if (!rate.allowed) {
      res.setHeader('Retry-After', String(rate.retryAfterSeconds));
      res.status(429).json({
        error: `Rate limit exceeded. Maximum 5 messages per 10 seconds. Please retry in ${rate.retryAfterSeconds}s.`,
      });
      return;
    }

    const moderation = await moderateChatMessage(text);
    if (!moderation.allowed) {
      res.status(422).json({
        error: moderation.reason || 'Your message was blocked by chat moderation.',
      });
      return;
    }

    const [saved, author] = await Promise.all([
      Chat.create({
        userId: req.user.userId,
        matchId,
        text,
      }),
      User.findById(req.user.userId).select('name').lean(),
    ]);

    const chatData: ChatMessageDTO = {
      id: String(saved._id),
      user: {
        name: author?.name ?? 'Fan',
      },
      text: saved.text,
      createdAt: saved.createdAt,
    };

    broadcastToMatch(matchId, {
      type: 'chat',
      matchId,
      data: chatData,
    });

    res.status(201).json({ message: chatData });
  } catch (error) {
    next(error);
  }
}

export async function getChatHistory(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawMatchId = req.params.matchId ?? req.params.id;
    const matchId = Array.isArray(rawMatchId) ? rawMatchId[0] : rawMatchId;
    const rawLimit = req.query.limit;
    const rawBefore = req.query.before;

    let limit = 30;
    if (rawLimit !== undefined) {
      const parsed = Number(rawLimit);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
        throw new AppError('Invalid limit: must be an integer between 1 and 50', 400);
      }
      limit = parsed;
    }

    const filter: { matchId: string; createdAt?: { $lt: Date } } = { matchId };
    if (typeof rawBefore === 'string' && rawBefore.trim()) {
      const beforeDate = new Date(rawBefore);
      if (Number.isNaN(beforeDate.getTime())) {
        throw new AppError('Invalid before cursor: must be a valid ISO timestamp', 400);
      }
      filter.createdAt = { $lt: beforeDate };
    }

    const docs = await Chat.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .populate<{ userId: { name?: string } | null }>('userId', 'name')
      .lean();

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    const chronological = sliced.reverse();

    const messages: ChatMessageDTO[] = chronological.map((doc) => ({
      id: String(doc._id),
      user: {
        name:
          doc.userId && typeof doc.userId === 'object' && 'name' in doc.userId && doc.userId.name
            ? doc.userId.name
            : 'Fan',
      },
      text: doc.text,
      createdAt: doc.createdAt,
    }));

    const nextCursor =
      hasMore && messages.length > 0 ? new Date(messages[0].createdAt).toISOString() : null;

    res.status(200).json({ messages, hasMore, nextCursor });
  } catch (error) {
    next(error);
  }
}

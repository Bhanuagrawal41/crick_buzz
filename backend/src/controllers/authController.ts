import bcrypt from 'bcrypt';
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/errorHandler.js';
import { User, type IUser } from '../models/User.js';
import { signToken } from '../utils/jwt.js';

const SALT_ROUNDS = 10;

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(6, 'Password must be at least 6 characters').max(128),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

function toSafeUser(user: Pick<IUser, 'name' | 'email' | 'role' | 'createdAt'> & { _id: unknown }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
  };
}

export async function signup(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { name, email, password } = req.body as z.infer<typeof signupSchema>;

    const existing = await User.findOne({ email });
    if (existing) {
      throw new AppError('Email is already registered', 409);
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Role is always enforced server-side as 'fan' on public signup.
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'fan',
    });

    const token = signToken({
      sub: String(user._id),
      role: user.role,
    });

    res.status(201).json({
      token,
      user: toSafeUser(user),
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;

    const user = await User.findOne({ email });
    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid email or password', 401);
    }

    const token = signToken({
      sub: String(user._id),
      role: user.role,
    });

    res.status(200).json({
      token,
      user: toSafeUser(user),
    });
  } catch (error) {
    next(error);
  }
}

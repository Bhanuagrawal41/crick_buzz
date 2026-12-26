import mongoose from 'mongoose';
import { env } from './env.js';

let listenersRegistered = false;

export async function connectDB(uri = env.MONGODB_URI): Promise<typeof mongoose> {
  if (!uri) {
    throw new Error('MONGODB_URI is not configured. Set it in backend/.env.');
  }

  if (!listenersRegistered) {
    listenersRegistered = true;

    mongoose.connection.on('connected', () => {
      console.log('[MongoDB] Connected to MongoDB Atlas');
    });

    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB] Connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB] Disconnected from MongoDB');
    });
  }

  try {
    return await mongoose.connect(uri);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown MongoDB connection error';
    console.error('[MongoDB] Initial connection failed:', message);
    throw error;
  }
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

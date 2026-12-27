import mongoose, { Document, Schema } from 'mongoose';

export interface IBall extends Document {
  matchId: string;
  seq: number;
  innings: number;
  over: number;
  ball: number;
  batter: string;
  bowler: string;
  runs: number;
  extras: number;
  totalRuns: number;
  isWicket: boolean;
  isLegal: boolean;
  commentary: string;
  commentaryAiGenerated?: boolean;
  createdAt: Date;
}

const ballSchema = new Schema<IBall>(
  {
    matchId: {
      type: String,
      required: true,
      trim: true,
    },
    seq: {
      type: Number,
      required: true,
      min: 1,
    },
    innings: {
      type: Number,
      required: true,
      min: 1,
      max: 2,
    },
    over: {
      type: Number,
      required: true,
      min: 0,
    },
    ball: {
      type: Number,
      required: true,
      min: 1,
    },
    batter: {
      type: String,
      required: true,
      trim: true,
    },
    bowler: {
      type: String,
      required: true,
      trim: true,
    },
    runs: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    extras: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    totalRuns: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    isWicket: {
      type: Boolean,
      required: true,
      default: false,
    },
    isLegal: {
      type: Boolean,
      required: true,
      default: true,
    },
    commentary: {
      type: String,
      default: '',
      trim: true,
    },
    commentaryAiGenerated: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, innings: 1, over: 1, ball: 1 });

export const Ball = mongoose.model<IBall>('Ball', ballSchema);

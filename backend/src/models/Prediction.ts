import mongoose, { Document, Schema, Types } from 'mongoose';

export type PredictionBucket = '0-5' | '6-10' | '11+';

export interface IPrediction extends Document {
  userId: Types.ObjectId;
  matchId: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  points: number;
  scored: boolean;
  actualRuns: number | null;
  actualBucket: PredictionBucket | null;
  createdAt: Date;
}

const predictionSchema = new Schema<IPrediction>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    matchId: {
      type: String,
      required: true,
      trim: true,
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
      min: 1,
    },
    bucket: {
      type: String,
      enum: ['0-5', '6-10', '11+'],
      required: true,
      trim: true,
    },
    points: {
      type: Number,
      default: 0,
      required: true,
    },
    scored: {
      type: Boolean,
      default: false,
      required: true,
    },
    actualRuns: {
      type: Number,
      default: null,
    },
    actualBucket: {
      type: String,
      enum: ['0-5', '6-10', '11+', null],
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

predictionSchema.index({ userId: 1, matchId: 1, innings: 1, over: 1 }, { unique: true });
predictionSchema.index({ matchId: 1, innings: 1, over: 1, scored: 1 });
predictionSchema.index({ matchId: 1, points: -1 });

export const Prediction = mongoose.model<IPrediction>('Prediction', predictionSchema);

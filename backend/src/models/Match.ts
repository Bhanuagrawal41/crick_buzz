import mongoose, { Document, Schema } from 'mongoose';

export type MatchStatus = 'upcoming' | 'live' | 'completed';

export interface IMatch extends Document {
  matchId: string;
  teams: string[];
  status: MatchStatus;
  currentInnings: number;
  createdAt: Date;
}

const matchSchema = new Schema<IMatch>(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    teams: {
      type: [String],
      required: true,
      validate: {
        validator: (val: string[]) => Array.isArray(val) && val.length === 2,
        message: 'A match must have exactly 2 teams',
      },
    },
    status: {
      type: String,
      enum: ['upcoming', 'live', 'completed'],
      default: 'upcoming',
      required: true,
    },
    currentInnings: {
      type: Number,
      default: 1,
      min: 1,
      max: 2,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

matchSchema.index({ matchId: 1 }, { unique: true });
matchSchema.index({ status: 1, createdAt: -1 });

export const Match = mongoose.model<IMatch>('Match', matchSchema);

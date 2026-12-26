import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IChat extends Document {
  userId: Types.ObjectId;
  matchId: string;
  text: string;
  createdAt: Date;
}

const chatSchema = new Schema<IChat>(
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
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 500,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

chatSchema.index({ matchId: 1, createdAt: -1 });

export const Chat = mongoose.model<IChat>('Chat', chatSchema);

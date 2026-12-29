import { Schema, Types, model } from 'mongoose';

interface SessionFields {
  tokenHash: string;
  userId: Types.ObjectId;
  expiresAt: Date;
}

const sessionSchema = new Schema<SessionFields>({
  tokenHash: { type: String, required: true, unique: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});

export const SessionModel = model<SessionFields>('Session', sessionSchema);

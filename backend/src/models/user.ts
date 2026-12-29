import { Schema, Types, model } from 'mongoose';

export interface UserFields {
  name: string;
  email: string;
  passwordHash: string;
  roleId: Types.ObjectId;
  createdBy: Types.ObjectId | null;
  bootstrapAdmin: boolean;
}

const userSchema = new Schema<UserFields>({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  bootstrapAdmin: { type: Boolean, default: false },
}, { timestamps: true });

userSchema.index({ bootstrapAdmin: 1 }, { unique: true, partialFilterExpression: { bootstrapAdmin: true } });

export const UserModel = model<UserFields>('User', userSchema);

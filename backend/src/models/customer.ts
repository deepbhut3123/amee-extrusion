import { Schema, Types, model } from 'mongoose';

export interface CustomerFields {
  name: string;
  phone: string;
  email: string;
  address: string;
  createdBy: Types.ObjectId;
}

const customerSchema = new Schema<CustomerFields>({
  name: { type: String, required: true, trim: true },
  phone: { type: String, default: '', trim: true },
  email: { type: String, default: '', trim: true, lowercase: true },
  address: { type: String, default: '', trim: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

customerSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export const CustomerModel = model<CustomerFields>('Customer', customerSchema);

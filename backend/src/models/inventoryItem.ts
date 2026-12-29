import { Schema, Types, model } from 'mongoose';

export type InventoryKind = 'jobWork' | 'inHouse';

export interface InventoryItemFields {
  kind: InventoryKind;
  name: string;
  sku: string;
  quantity?: number;
  unit: string;
  reference: string;
  notes: string;
  legacyImported: boolean;
  createdBy: Types.ObjectId;
}

const inventoryItemSchema = new Schema<InventoryItemFields>({
  kind: { type: String, enum: ['jobWork', 'inHouse'], required: true },
  name: { type: String, required: true, trim: true },
  sku: { type: String, required: true, trim: true },
  quantity: { type: Number, min: 0 },
  unit: { type: String, required: true, trim: true },
  reference: { type: String, default: '', trim: true },
  notes: { type: String, default: '', trim: true },
  legacyImported: { type: Boolean, default: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

inventoryItemSchema.index({ kind: 1, sku: 1 }, { unique: true });

export const InventoryItemModel = model<InventoryItemFields>('InventoryItem', inventoryItemSchema);

import { Schema, Types, model } from 'mongoose';
import type { InventoryKind } from './inventoryItem.js';

export interface InventoryStockFields {
  kind: InventoryKind;
  productId: Types.ObjectId;
  quantity: number;
  createdBy: Types.ObjectId;
}

const inventoryStockSchema = new Schema<InventoryStockFields>({
  kind: { type: String, enum: ['jobWork', 'inHouse'], required: true },
  productId: { type: Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
  quantity: { type: Number, required: true, min: 0 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

inventoryStockSchema.index({ productId: 1 }, { unique: true });

export const InventoryStockModel = model<InventoryStockFields>('InventoryStock', inventoryStockSchema);

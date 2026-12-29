import { Schema, Types, model } from 'mongoose';
import type { InventoryKind } from './inventoryItem.js';

export type ProductionStage = 'extrusion' | 'annealing' | 'lacquering' | 'printing' | 'latexing';
export type MovementType = 'slugPurchase' | 'slugConsumption' | 'production' | ProductionStage | 'dispatch';
export interface WorkOrderMovement {
  type: MovementType;
  amount: number;
  recordedAt: Date;
  recordedBy: Types.ObjectId;
}
export interface WorkOrderFields {
  orderNo: string;
  customerId: Types.ObjectId;
  productId: Types.ObjectId;
  kind: InventoryKind;
  orderedNos: number;
  dueDate: Date | null;
  notes: string;
  movements: WorkOrderMovement[];
  createdBy: Types.ObjectId;
}

const movementSchema = new Schema<WorkOrderMovement>({
  type: { type: String, enum: ['slugPurchase', 'slugConsumption', 'production', 'extrusion', 'annealing', 'lacquering', 'printing', 'latexing', 'dispatch'], required: true },
  amount: { type: Number, required: true, min: 0 },
  recordedAt: { type: Date, required: true, default: Date.now },
  recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { _id: false });

const workOrderSchema = new Schema<WorkOrderFields>({
  orderNo: { type: String, required: true, trim: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
  productId: { type: Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
  kind: { type: String, enum: ['jobWork', 'inHouse'], required: true },
  orderedNos: { type: Number, required: true, min: 1 },
  dueDate: { type: Date, default: null },
  notes: { type: String, default: '', trim: true },
  movements: { type: [movementSchema], default: [] },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, optimisticConcurrency: true });

workOrderSchema.index({ orderNo: 1 }, { unique: true });
workOrderSchema.index({ kind: 1, customerId: 1 });

export const WorkOrderModel = model<WorkOrderFields>('WorkOrder', workOrderSchema);

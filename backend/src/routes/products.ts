import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { actorOf, requireAuth } from '../auth.js';
import { InventoryItemModel, type InventoryKind } from '../models/inventoryItem.js';
import { InventoryStockModel } from '../models/inventoryStock.js';
import { WorkOrderModel } from '../models/workOrder.js';
import { canAccess } from '../permissions.js';

export const productsRouter = Router();
productsRouter.use(requireAuth);

const productSchema = z.object({
  name: z.string().trim().min(1).max(120),
  sku: z.string().trim().min(1).max(80),
  unit: z.string().trim().min(1).max(30),
  reference: z.string().trim().max(120).default(''),
  notes: z.string().trim().max(500).default(''),
}).strict();
const updateSchema = productSchema.partial().extend({ kind: z.enum(['jobWork', 'inHouse']).optional() }).strict();

function kindFromPath(value: string): InventoryKind | null {
  return value === 'job-work' ? 'jobWork' : value === 'in-house' ? 'inHouse' : null;
}

export function publicProduct(item: { _id: unknown; kind: InventoryKind; name: string; sku: string; unit: string; reference: string; notes: string; createdBy: unknown }) {
  return { id: String(item._id), kind: item.kind, name: item.name, sku: item.sku, unit: item.unit, reference: item.reference, notes: item.notes, createdBy: String(item.createdBy) };
}

productsRouter.get('/:kind/options', async (request, response) => {
  const kind = kindFromPath(request.params.kind);
  if (!kind) { response.status(404).json({ error: 'Product type not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, kind, 'create')) { response.status(403).json({ error: 'No permission to add inventory entries' }); return; }
  const products = await InventoryItemModel.find({ kind }).sort({ name: 1 }).select('name sku unit').lean();
  response.json(products.map((product) => ({ id: String(product._id), name: product.name, sku: product.sku, unit: product.unit })));
});

productsRouter.get('/:kind', async (request, response) => {
  const kind = kindFromPath(request.params.kind);
  if (!kind) { response.status(404).json({ error: 'Product type not found' }); return; }
  const actor = actorOf(request);
  const rule = actor.permissions[kind];
  if (!rule?.view || (!rule.own && !rule.all)) { response.status(403).json({ error: 'No permission to view products' }); return; }
  const filter = rule.all ? { kind } : { kind, createdBy: actor.id };
  const products = await InventoryItemModel.find(filter).sort({ name: 1 }).lean();
  response.json(products.map(publicProduct));
});

productsRouter.post('/:kind', async (request, response) => {
  const kind = kindFromPath(request.params.kind);
  if (!kind) { response.status(404).json({ error: 'Product type not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, kind, 'create')) { response.status(403).json({ error: 'No permission to add products' }); return; }
  const parsed = productSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Enter valid product details', issues: parsed.error.flatten() }); return; }
  try {
    const item = await InventoryItemModel.create({ ...parsed.data, kind, legacyImported: true, createdBy: actor.id });
    response.status(201).json(publicProduct(item));
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) { response.status(409).json({ error: 'Item code already exists in this product type' }); return; }
    throw error;
  }
});

productsRouter.patch('/:kind/:id', async (request, response) => {
  const kind = kindFromPath(request.params.kind);
  if (!kind) { response.status(404).json({ error: 'Product type not found' }); return; }
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid product ID' }); return; }
  const item = await InventoryItemModel.findOne({ _id: request.params.id, kind });
  if (!item) { response.status(404).json({ error: 'Product not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, kind, 'update', String(item.createdBy) === actor.id)) { response.status(403).json({ error: 'No permission to edit this product' }); return; }
  const parsed = updateSchema.safeParse(request.body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) { response.status(400).json({ error: 'Enter valid product details' }); return; }
  const { kind: targetKind, ...changes } = parsed.data;
  if (targetKind && targetKind !== kind && await WorkOrderModel.exists({ productId: item._id })) {
    response.status(409).json({ error: 'Product type cannot change while it has work orders' }); return;
  }
  if (targetKind && targetKind !== kind && !canAccess(actor.permissions, targetKind, 'create')) {
    response.status(403).json({ error: 'No permission to move this product to the selected type' }); return;
  }
  item.set(changes);
  if (targetKind) item.kind = targetKind;
  try { await item.save(); }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) { response.status(409).json({ error: 'Item code already exists in this product type' }); return; }
    throw error;
  }
  if (targetKind && targetKind !== kind) await InventoryStockModel.updateOne({ productId: item._id }, { $set: { kind: targetKind } });
  response.json(publicProduct(item));
});

productsRouter.delete('/:kind/:id', async (request, response) => {
  const kind = kindFromPath(request.params.kind);
  if (!kind) { response.status(404).json({ error: 'Product type not found' }); return; }
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid product ID' }); return; }
  const item = await InventoryItemModel.findOne({ _id: request.params.id, kind });
  if (!item) { response.status(404).json({ error: 'Product not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, kind, 'delete', String(item.createdBy) === actor.id)) { response.status(403).json({ error: 'No permission to delete this product' }); return; }
  const stock = await InventoryStockModel.findOne({ productId: item._id });
  if (stock) { response.status(409).json({ error: 'Remove this product from inventory before deleting it' }); return; }
  if (await WorkOrderModel.exists({ productId: item._id })) { response.status(409).json({ error: 'Product has work orders and cannot be deleted' }); return; }
  await item.deleteOne();
  response.status(204).send();
});

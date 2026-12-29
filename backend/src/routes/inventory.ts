import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { actorOf, requireAuth } from '../auth.js';
import { InventoryItemModel, type InventoryKind } from '../models/inventoryItem.js';
import { InventoryStockModel } from '../models/inventoryStock.js';
import { canAccess } from '../permissions.js';

export const inventoryRouter = Router();
inventoryRouter.use(requireAuth);

const createSchema = z.object({
  productId: z.string().refine((value) => Types.ObjectId.isValid(value)),
  quantity: z.number().finite().min(0),
}).strict();
const updateSchema = z.object({ quantity: z.number().finite().min(0) }).strict();

function kindFromPath(value: string): InventoryKind | null {
  return value === 'job-work' ? 'jobWork' : value === 'in-house' ? 'inHouse' : null;
}

function publicStock(stock: { _id: unknown; kind: InventoryKind; productId: unknown; quantity: number; createdBy: unknown }, product: { name: string; sku: string; unit: string }) {
  return { id: String(stock._id), kind: stock.kind, productId: String(stock.productId), name: product.name, sku: product.sku, unit: product.unit, quantity: stock.quantity, createdBy: String(stock.createdBy) };
}

inventoryRouter.get('/:kind', async (request, response) => {
  const kind = kindFromPath(request.params.kind);
  if (!kind) { response.status(404).json({ error: 'Inventory not found' }); return; }
  const actor = actorOf(request);
  const rule = actor.permissions[kind];
  if (!rule?.view || (!rule.own && !rule.all)) { response.status(403).json({ error: 'No permission to view this inventory' }); return; }
  const filter = rule.all ? { kind } : { kind, createdBy: actor.id };
  const stocks = await InventoryStockModel.find(filter).lean();
  const products = await InventoryItemModel.find({ _id: { $in: stocks.map((stock) => stock.productId) }, kind }).lean();
  const byId = new Map(products.map((product) => [String(product._id), product]));
  response.json(stocks.flatMap((stock) => {
    const product = byId.get(String(stock.productId));
    return product ? [publicStock(stock, product)] : [];
  }).sort((a, b) => a.name.localeCompare(b.name)));
});

inventoryRouter.post('/:kind', async (request, response) => {
  const kind = kindFromPath(request.params.kind);
  if (!kind) { response.status(404).json({ error: 'Inventory not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, kind, 'create')) { response.status(403).json({ error: 'No permission to add inventory entries' }); return; }
  const parsed = createSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Choose a product and enter a valid quantity' }); return; }
  const product = await InventoryItemModel.findOne({ _id: parsed.data.productId, kind });
  if (!product) { response.status(404).json({ error: 'Product not found in this type' }); return; }
  try {
    const stock = await InventoryStockModel.create({ ...parsed.data, kind, createdBy: actor.id });
    response.status(201).json(publicStock(stock, product));
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) { response.status(409).json({ error: 'This product is already in the inventory' }); return; }
    throw error;
  }
});

inventoryRouter.patch('/:kind/:id', async (request, response) => {
  const kind = kindFromPath(request.params.kind);
  if (!kind) { response.status(404).json({ error: 'Inventory not found' }); return; }
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid inventory entry ID' }); return; }
  const stock = await InventoryStockModel.findOne({ _id: request.params.id, kind });
  if (!stock) { response.status(404).json({ error: 'Inventory entry not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, kind, 'update', String(stock.createdBy) === actor.id)) { response.status(403).json({ error: 'No permission to update this inventory entry' }); return; }
  const parsed = updateSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Enter a valid quantity' }); return; }
  const product = await InventoryItemModel.findOne({ _id: stock.productId, kind });
  if (!product) { response.status(404).json({ error: 'Product not found in this type' }); return; }
  stock.quantity = parsed.data.quantity;
  await stock.save();
  response.json(publicStock(stock, product));
});

inventoryRouter.delete('/:kind/:id', async (request, response) => {
  const kind = kindFromPath(request.params.kind);
  if (!kind) { response.status(404).json({ error: 'Inventory not found' }); return; }
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid inventory entry ID' }); return; }
  const stock = await InventoryStockModel.findOne({ _id: request.params.id, kind });
  if (!stock) { response.status(404).json({ error: 'Inventory entry not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, kind, 'delete', String(stock.createdBy) === actor.id)) { response.status(403).json({ error: 'No permission to remove this inventory entry' }); return; }
  await stock.deleteOne();
  response.status(204).send();
});

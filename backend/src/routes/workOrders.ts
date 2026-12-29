import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { actorOf, requireAuth } from '../auth.js';
import { CustomerModel } from '../models/customer.js';
import { InventoryItemModel } from '../models/inventoryItem.js';
import { WorkOrderModel, type WorkOrderFields } from '../models/workOrder.js';
import { UserModel } from '../models/user.js';
import { canAccess } from '../permissions.js';
import { movementError, orderProgress } from '../workOrderFlow.js';

export const workOrdersRouter = Router();
workOrdersRouter.use(requireAuth);

const id = z.string().refine((value) => Types.ObjectId.isValid(value));
const orderSchema = z.object({
  orderNo: z.string().trim().min(1).max(80),
  customerId: id,
  productId: id,
  orderedNos: z.number().int().positive(),
  dueDate: z.union([z.string().date(), z.literal('')]).default(''),
  notes: z.string().trim().max(500).default(''),
}).strict();
const editSchema = orderSchema.pick({ orderNo: true, orderedNos: true, dueDate: true, notes: true }).partial().strict();
const movementSchema = z.object({
  type: z.enum(['slugPurchase', 'slugConsumption', 'extrusion', 'annealing', 'lacquering', 'printing', 'latexing', 'dispatch']),
  amount: z.number().finite().positive(),
}).strict();

async function publicOrders(orders: Array<WorkOrderFields & { _id: unknown }>) {
  const customers = await CustomerModel.find({ _id: { $in: orders.map((order) => order.customerId) } }).select('name').lean();
  const products = await InventoryItemModel.find({ _id: { $in: orders.map((order) => order.productId) } }).select('name sku unit').lean();
  const users = await UserModel.find({ _id: { $in: orders.flatMap((order) => order.movements.map((movement) => movement.recordedBy)) } }).select('name').lean();
  const customerNames = new Map(customers.map((customer) => [String(customer._id), customer.name]));
  const productNames = new Map(products.map((product) => [String(product._id), product]));
  const userNames = new Map(users.map((user) => [String(user._id), user.name]));
  return orders.map((order) => {
    const product = productNames.get(String(order.productId));
    return {
      id: String(order._id), orderNo: order.orderNo,
      customerId: String(order.customerId), customerName: customerNames.get(String(order.customerId)) ?? 'Unknown customer',
      productId: String(order.productId), productName: product?.name ?? 'Unknown product', productSku: product?.sku ?? '', productUnit: product?.unit ?? 'pcs',
      kind: order.kind, orderedNos: order.orderedNos, dueDate: order.dueDate, notes: order.notes,
      movements: order.movements.map((movement) => ({ type: movement.type, amount: movement.amount, recordedAt: movement.recordedAt, recordedBy: String(movement.recordedBy), recordedByName: userNames.get(String(movement.recordedBy)) ?? 'Former user' })),
      createdBy: String(order.createdBy), ...orderProgress(order.orderedNos, order.movements),
    };
  });
}

workOrdersRouter.get('/options', async (request, response) => {
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'workOrders', 'create')) { response.status(403).json({ error: 'No permission to add work orders' }); return; }
  const products = await InventoryItemModel.find({ kind: 'inHouse' }).sort({ name: 1 }).select('name sku kind').lean();
  response.json(products.map((product) => ({ id: String(product._id), name: product.name, sku: product.sku, kind: product.kind })));
});

workOrdersRouter.get('/pending/:kind', async (request, response) => {
  if (request.params.kind !== 'in-house') { response.status(404).json({ error: 'Inventory not found' }); return; }
  const actor = actorOf(request);
  const inventoryRule = actor.permissions.inHouse;
  const orderRule = actor.permissions.workOrders;
  if (!inventoryRule?.view || (!inventoryRule.own && !inventoryRule.all) || !orderRule?.view || (!orderRule.own && !orderRule.all)) {
    response.status(403).json({ error: 'No permission to view pending orders' }); return;
  }
  const filter = inventoryRule.all && orderRule.all ? { kind: 'inHouse' } : { kind: 'inHouse', createdBy: actor.id };
  const orders = await WorkOrderModel.find(filter).sort({ createdAt: -1 }).lean();
  response.json((await publicOrders(orders)).filter((order) => order.pendingNos > 0));
});

workOrdersRouter.get('/', async (request, response) => {
  const actor = actorOf(request);
  const rule = actor.permissions.workOrders;
  if (!rule?.view || (!rule.own && !rule.all)) { response.status(403).json({ error: 'No permission to view work orders' }); return; }
  const orders = await WorkOrderModel.find(rule.all ? { kind: 'inHouse' } : { kind: 'inHouse', createdBy: actor.id }).sort({ createdAt: -1 }).lean();
  response.json(await publicOrders(orders));
});

workOrdersRouter.post('/', async (request, response) => {
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'workOrders', 'create')) { response.status(403).json({ error: 'No permission to add work orders' }); return; }
  const parsed = orderSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Enter valid work order details' }); return; }
  const [customer, product] = await Promise.all([CustomerModel.findById(parsed.data.customerId), InventoryItemModel.findById(parsed.data.productId)]);
  if (!customer || !product || product.kind !== 'inHouse') { response.status(400).json({ error: 'Choose an existing customer and In House product' }); return; }
  try {
    const order = await WorkOrderModel.create({ ...parsed.data, dueDate: parsed.data.dueDate ? new Date(`${parsed.data.dueDate}T00:00:00.000Z`) : null, kind: product.kind, movements: [], createdBy: actor.id });
    response.status(201).json((await publicOrders([order]))[0]);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) { response.status(409).json({ error: 'Work order number already exists' }); return; }
    throw error;
  }
});

workOrdersRouter.patch('/:id', async (request, response) => {
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid work order ID' }); return; }
  const order = await WorkOrderModel.findOne({ _id: request.params.id, kind: 'inHouse' });
  if (!order) { response.status(404).json({ error: 'Work order not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'workOrders', 'update', String(order.createdBy) === actor.id)) { response.status(403).json({ error: 'No permission to edit this work order' }); return; }
  const parsed = editSchema.safeParse(request.body);
  if (!parsed.success || !Object.keys(parsed.data).length) { response.status(400).json({ error: 'Enter valid work order details' }); return; }
  if (parsed.data.orderedNos !== undefined && parsed.data.orderedNos < orderProgress(order.orderedNos, order.movements).dispatchedNos) { response.status(400).json({ error: 'Order quantity cannot be below dispatched tubes' }); return; }
  if (parsed.data.orderNo !== undefined) order.orderNo = parsed.data.orderNo;
  if (parsed.data.orderedNos !== undefined) order.orderedNos = parsed.data.orderedNos;
  if (parsed.data.dueDate !== undefined) order.dueDate = parsed.data.dueDate ? new Date(`${parsed.data.dueDate}T00:00:00.000Z`) : null;
  if (parsed.data.notes !== undefined) order.notes = parsed.data.notes;
  try { await order.save(); }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) { response.status(409).json({ error: 'Work order number already exists' }); return; }
    throw error;
  }
  response.json((await publicOrders([order]))[0]);
});

workOrdersRouter.post('/:id/movements', async (request, response) => {
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid work order ID' }); return; }
  const order = await WorkOrderModel.findOne({ _id: request.params.id, kind: 'inHouse' });
  if (!order) { response.status(404).json({ error: 'Work order not found' }); return; }
  const actor = actorOf(request);
  const own = String(order.createdBy) === actor.id;
  if (!canAccess(actor.permissions, 'workOrders', 'view', own) || !(canAccess(actor.permissions, 'workOrders', 'update', own) || canAccess(actor.permissions, 'inHouse', 'update', own))) { response.status(403).json({ error: 'No permission to record production activity' }); return; }
  const parsed = movementSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Enter a valid activity and amount' }); return; }
  const problem = movementError(parsed.data.type, parsed.data.amount, order.orderedNos, order.movements);
  if (problem) { response.status(400).json({ error: problem }); return; }
  order.movements.push({ ...parsed.data, recordedAt: new Date(), recordedBy: new Types.ObjectId(actor.id) });
  try { await order.save(); }
  catch (error) {
    if (error && typeof error === 'object' && 'name' in error && error.name === 'VersionError') { response.status(409).json({ error: 'Work order changed. Refresh and try again' }); return; }
    throw error;
  }
  response.json((await publicOrders([order]))[0]);
});

workOrdersRouter.delete('/:id', async (request, response) => {
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid work order ID' }); return; }
  const order = await WorkOrderModel.findOne({ _id: request.params.id, kind: 'inHouse' });
  if (!order) { response.status(404).json({ error: 'Work order not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'workOrders', 'delete', String(order.createdBy) === actor.id)) { response.status(403).json({ error: 'No permission to delete this work order' }); return; }
  if (order.movements.length) { response.status(409).json({ error: 'Work orders with recorded activity cannot be deleted' }); return; }
  await order.deleteOne();
  response.status(204).send();
});

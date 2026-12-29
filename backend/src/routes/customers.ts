import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { actorOf, requireAuth } from '../auth.js';
import { CustomerModel } from '../models/customer.js';
import { WorkOrderModel } from '../models/workOrder.js';
import { canAccess } from '../permissions.js';

export const customersRouter = Router();
customersRouter.use(requireAuth);

const customerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(30).default(''),
  email: z.union([z.literal(''), z.string().trim().email().max(254)]).default(''),
  address: z.string().trim().max(300).default(''),
}).strict();

function publicCustomer(customer: { _id: unknown; name: string; phone: string; email: string; address: string; createdBy: unknown }) {
  return { id: String(customer._id), name: customer.name, phone: customer.phone, email: customer.email, address: customer.address, createdBy: String(customer.createdBy) };
}

customersRouter.get('/options', async (request, response) => {
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'workOrders', 'create')) { response.status(403).json({ error: 'No permission to create work orders' }); return; }
  const customers = await CustomerModel.find().sort({ name: 1 }).select('name').lean();
  response.json(customers.map((customer) => ({ id: String(customer._id), name: customer.name })));
});

customersRouter.get('/', async (request, response) => {
  const actor = actorOf(request);
  const rule = actor.permissions.customers;
  if (!rule?.view || (!rule.own && !rule.all)) { response.status(403).json({ error: 'No permission to view customers' }); return; }
  const customers = await CustomerModel.find(rule.all ? {} : { createdBy: actor.id }).sort({ name: 1 }).lean();
  response.json(customers.map(publicCustomer));
});

customersRouter.post('/', async (request, response) => {
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'customers', 'create')) { response.status(403).json({ error: 'No permission to add customers' }); return; }
  const parsed = customerSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Enter valid customer details' }); return; }
  try {
    const customer = await CustomerModel.create({ ...parsed.data, createdBy: actor.id });
    response.status(201).json(publicCustomer(customer));
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) { response.status(409).json({ error: 'Customer name already exists' }); return; }
    throw error;
  }
});

customersRouter.patch('/:id', async (request, response) => {
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid customer ID' }); return; }
  const customer = await CustomerModel.findById(request.params.id);
  if (!customer) { response.status(404).json({ error: 'Customer not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'customers', 'update', String(customer.createdBy) === actor.id)) { response.status(403).json({ error: 'No permission to edit this customer' }); return; }
  const parsed = customerSchema.partial().strict().safeParse(request.body);
  if (!parsed.success || !Object.keys(parsed.data).length) { response.status(400).json({ error: 'Enter valid customer details' }); return; }
  customer.set(parsed.data);
  try { await customer.save(); }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) { response.status(409).json({ error: 'Customer name already exists' }); return; }
    throw error;
  }
  response.json(publicCustomer(customer));
});

customersRouter.delete('/:id', async (request, response) => {
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid customer ID' }); return; }
  const customer = await CustomerModel.findById(request.params.id);
  if (!customer) { response.status(404).json({ error: 'Customer not found' }); return; }
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'customers', 'delete', String(customer.createdBy) === actor.id)) { response.status(403).json({ error: 'No permission to delete this customer' }); return; }
  if (await WorkOrderModel.exists({ customerId: customer._id })) { response.status(409).json({ error: 'Customer has work orders and cannot be deleted' }); return; }
  await customer.deleteOne();
  response.status(204).send();
});

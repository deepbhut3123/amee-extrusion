import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { actorOf, requireAuth, type Actor } from '../auth.js';
import { RoleModel } from '../models/role.js';
import { SessionModel } from '../models/session.js';
import { UserModel } from '../models/user.js';
import { canAccess, canAssignPermissions } from '../permissions.js';
import { hashPassword } from '../security.js';

export const usersRouter = Router();
usersRouter.use(requireAuth);

const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
  roleId: z.string().refine(Types.ObjectId.isValid, 'Invalid role'),
});
const updateSchema = createSchema.omit({ password: true }).partial().extend({ password: z.string().min(8).max(128).optional() });

function ownsUser(actor: Actor, user: { _id: unknown; createdBy: unknown }): boolean {
  return String(user._id) === actor.id || String(user.createdBy ?? '') === actor.id;
}

async function publicUsers(users: Array<{ _id: unknown; name: string; email: string; roleId: Types.ObjectId; createdBy: unknown; bootstrapAdmin: boolean }>) {
  const roles = await RoleModel.find({ _id: { $in: users.map((user) => user.roleId) } });
  const roleNames = new Map(roles.map((role) => [String(role._id), role.name]));
  return users.map((user) => ({
    id: String(user._id), name: user.name, email: user.email,
    roleId: String(user.roleId), roleName: roleNames.get(String(user.roleId)) ?? 'Unknown',
    createdBy: user.createdBy ? String(user.createdBy) : null, bootstrapAdmin: user.bootstrapAdmin,
  }));
}

usersRouter.get('/', async (request, response) => {
  const actor = actorOf(request);
  const rule = actor.permissions.users;
  if (!rule.view || (!rule.own && !rule.all)) {
    response.status(403).json({ error: 'No permission to view users' });
    return;
  }
  const filter = rule.all ? {} : { $or: [{ _id: actor.id }, { createdBy: actor.id }] };
  const users = await UserModel.find(filter).sort({ name: 1 }).lean();
  response.json(await publicUsers(users));
});

usersRouter.post('/', async (request, response) => {
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'users', 'create')) {
    response.status(403).json({ error: 'No permission to create users' });
    return;
  }
  const parsed = createSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'Invalid user details', issues: parsed.error.flatten() });
    return;
  }
  const role = await RoleModel.findById(parsed.data.roleId);
  if (!role || !canAssignPermissions(actor.permissions, role.permissions)) {
    response.status(403).json({ error: 'Cannot assign this role' });
    return;
  }
  try {
    const user = await UserModel.create({
      name: parsed.data.name, email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password), roleId: role._id,
      createdBy: actor.id, bootstrapAdmin: false,
    });
    response.status(201).json((await publicUsers([user]))[0]);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      response.status(409).json({ error: 'Email already registered' });
      return;
    }
    throw error;
  }
});

usersRouter.patch('/:id', async (request, response) => {
  const actor = actorOf(request);
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid user ID' }); return; }
  const user = await UserModel.findById(request.params.id).select('+passwordHash');
  if (!user) { response.status(404).json({ error: 'User not found' }); return; }
  if (!canAccess(actor.permissions, 'users', 'update', ownsUser(actor, user))) {
    response.status(403).json({ error: 'No permission to update this user' }); return;
  }
  const parsed = updateSchema.safeParse(request.body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
    response.status(400).json({ error: 'Invalid user details' }); return;
  }
  if (user.bootstrapAdmin && actor.id !== String(user._id)) {
    response.status(403).json({ error: 'The initial administrator is protected' }); return;
  }
  if (parsed.data.roleId && parsed.data.roleId !== String(user.roleId)) {
    if (!actor.permissions.users.all || actor.id === String(user._id) || user.bootstrapAdmin) {
      response.status(403).json({ error: 'Cannot change this account role' }); return;
    }
    const role = await RoleModel.findById(parsed.data.roleId);
    if (!role || !canAssignPermissions(actor.permissions, role.permissions)) {
      response.status(403).json({ error: 'Cannot assign this role' }); return;
    }
    user.roleId = role._id;
    await SessionModel.deleteMany({ userId: user._id });
  }
  if (parsed.data.name !== undefined) user.name = parsed.data.name;
  if (parsed.data.email !== undefined) user.email = parsed.data.email;
  if (parsed.data.password !== undefined) {
    user.passwordHash = await hashPassword(parsed.data.password);
    await SessionModel.deleteMany({ userId: user._id });
  }
  try {
    await user.save();
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      response.status(409).json({ error: 'Email already registered' }); return;
    }
    throw error;
  }
  response.json((await publicUsers([user]))[0]);
});

usersRouter.delete('/:id', async (request, response) => {
  const actor = actorOf(request);
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid user ID' }); return; }
  const user = await UserModel.findById(request.params.id);
  if (!user) { response.status(404).json({ error: 'User not found' }); return; }
  if (!canAccess(actor.permissions, 'users', 'delete', ownsUser(actor, user))) {
    response.status(403).json({ error: 'No permission to delete this user' }); return;
  }
  if (actor.id === String(user._id) || user.bootstrapAdmin) {
    response.status(403).json({ error: 'Cannot delete yourself or the initial administrator' }); return;
  }
  await UserModel.deleteOne({ _id: user._id });
  await SessionModel.deleteMany({ userId: user._id });
  response.status(204).send();
});

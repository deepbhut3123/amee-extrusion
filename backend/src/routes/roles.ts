import { Router } from 'express';
import { Types } from 'mongoose';
import { z } from 'zod';
import { actorOf, requireAuth, type Actor } from '../auth.js';
import { RoleModel } from '../models/role.js';
import { UserModel } from '../models/user.js';
import { basicPermissions, canAccess, canAssignPermissions, keepsAdministratorAccess, permissionsSchema } from '../permissions.js';

export const rolesRouter = Router();
rolesRouter.use(requireAuth);

const nameSchema = z.object({ name: z.string().trim().min(1).max(80) });

function ownsRole(actor: Actor, role: { createdBy: unknown }): boolean {
  return String(role.createdBy ?? '') === actor.id;
}

function publicRole(role: { _id: unknown; name: string; permissions: unknown; system: boolean; createdBy: unknown }) {
  return {
    id: String(role._id), name: role.name, permissions: role.permissions,
    system: role.system, createdBy: role.createdBy ? String(role.createdBy) : null,
  };
}

rolesRouter.get('/', async (request, response) => {
  const actor = actorOf(request);
  const rule = actor.permissions.roles;
  if (!rule.view || (!rule.own && !rule.all)) {
    response.status(403).json({ error: 'No permission to view roles' }); return;
  }
  const roles = await RoleModel.find().sort({ name: 1 }).lean();
  const visible = roles.filter((role) => canAccess(actor.permissions, 'roles', 'view', ownsRole(actor, role)));
  response.json(visible.map(publicRole));
});

rolesRouter.get('/assignable', async (request, response) => {
  const actor = actorOf(request);
  if (!actor.permissions.users.create && !(actor.permissions.users.update && actor.permissions.users.all)) {
    response.status(403).json({ error: 'No permission to assign roles' }); return;
  }
  const roles = await RoleModel.find().sort({ name: 1 }).lean();
  response.json(roles.filter((role) => canAssignPermissions(actor.permissions, role.permissions))
    .map((role) => ({ id: String(role._id), name: role.name })));
});

rolesRouter.post('/', async (request, response) => {
  const actor = actorOf(request);
  if (!canAccess(actor.permissions, 'roles', 'create')) {
    response.status(403).json({ error: 'No permission to create roles' }); return;
  }
  const parsed = nameSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Enter a role name' }); return; }
  try {
    const role = await RoleModel.create({
      name: parsed.data.name, permissions: basicPermissions,
      system: false, createdBy: actor.id,
    });
    response.status(201).json(publicRole(role));
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      response.status(409).json({ error: 'Role name already exists' }); return;
    }
    throw error;
  }
});

rolesRouter.patch('/:id', async (request, response) => {
  const actor = actorOf(request);
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid role ID' }); return; }
  const role = await RoleModel.findById(request.params.id);
  if (!role) { response.status(404).json({ error: 'Role not found' }); return; }
  if (!canAccess(actor.permissions, 'roles', 'update', ownsRole(actor, role))) {
    response.status(403).json({ error: 'No permission to update this role' }); return;
  }
  if (role.system) { response.status(403).json({ error: 'System roles cannot be changed' }); return; }
  const parsed = nameSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Enter a role name' }); return; }
  role.name = parsed.data.name;
  try {
    await role.save();
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      response.status(409).json({ error: 'Role name already exists' }); return;
    }
    throw error;
  }
  response.json(publicRole(role));
});

rolesRouter.get('/:id/permissions', async (request, response) => {
  const actor = actorOf(request);
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid role ID' }); return; }
  const role = await RoleModel.findById(request.params.id);
  if (!role) { response.status(404).json({ error: 'Role not found' }); return; }
  if (!canAccess(actor.permissions, 'roles', 'view', ownsRole(actor, role))) {
    response.status(403).json({ error: 'No permission to view this role' }); return;
  }
  response.json(publicRole(role));
});

rolesRouter.put('/:id/permissions', async (request, response) => {
  const actor = actorOf(request);
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid role ID' }); return; }
  const role = await RoleModel.findById(request.params.id);
  if (!role) { response.status(404).json({ error: 'Role not found' }); return; }
  if (!canAccess(actor.permissions, 'roles', 'update', ownsRole(actor, role))) {
    response.status(403).json({ error: 'No permission to edit permissions for this role' }); return;
  }
  const parsed = permissionsSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Invalid permission set', issues: parsed.error.flatten() }); return; }
  if (!actor.bootstrapAdmin && !canAssignPermissions(actor.permissions, parsed.data)) {
    response.status(403).json({ error: 'Cannot grant permissions you do not have' }); return;
  }
  if (role.system && role.name === 'Administrator' && !keepsAdministratorAccess(parsed.data)) {
    response.status(400).json({ error: 'Administrator must retain user visibility and role management access' }); return;
  }
  role.set('permissions', parsed.data);
  await role.save();
  response.json(publicRole(role));
});

rolesRouter.delete('/:id', async (request, response) => {
  const actor = actorOf(request);
  if (!Types.ObjectId.isValid(request.params.id)) { response.status(400).json({ error: 'Invalid role ID' }); return; }
  const role = await RoleModel.findById(request.params.id);
  if (!role) { response.status(404).json({ error: 'Role not found' }); return; }
  if (!canAccess(actor.permissions, 'roles', 'delete', ownsRole(actor, role))) {
    response.status(403).json({ error: 'No permission to delete this role' }); return;
  }
  if (role.system) { response.status(403).json({ error: 'System roles cannot be deleted' }); return; }
  if (await UserModel.exists({ roleId: role._id })) {
    response.status(409).json({ error: 'Move users to another role before deleting this role' }); return;
  }
  await RoleModel.deleteOne({ _id: role._id });
  response.status(204).send();
});

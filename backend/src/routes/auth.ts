import { Router } from 'express';
import { z } from 'zod';
import { actorOf, endSession, requireAuth, startSession } from '../auth.js';
import { RoleModel } from '../models/role.js';
import { SessionModel } from '../models/session.js';
import { UserModel } from '../models/user.js';
import { hashPassword, verifyPassword } from '../security.js';

export const authRouter = Router();

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128),
});
const registrationSchema = credentialsSchema.extend({ name: z.string().trim().min(1).max(120) });
const profileSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  currentPassword: z.string().optional(),
});
const passwordSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(128) });

authRouter.post('/register', async (request, response) => {
  const parsed = registrationSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'Enter a name, valid email, and password of at least 8 characters' });
    return;
  }
  const bootstrapAdmin = !(await UserModel.exists({}));
  const role = await RoleModel.findOne({ name: bootstrapAdmin ? 'Administrator' : 'User', system: true });
  if (!role) throw new Error('System roles are missing');

  try {
    const user = await UserModel.create({
      name: parsed.data.name, email: parsed.data.email,
      passwordHash: await hashPassword(parsed.data.password),
      roleId: role._id, createdBy: null, bootstrapAdmin,
    });
    await startSession(String(user._id), response);
    response.status(201).json({ user: {
      id: String(user._id), name: user.name, email: user.email,
      roleId: String(role._id), roleName: role.name, permissions: role.permissions,
      bootstrapAdmin: user.bootstrapAdmin,
    } });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      response.status(409).json({ error: 'Email already registered, or setup was completed by another request' });
      return;
    }
    throw error;
  }
});

authRouter.post('/login', async (request, response) => {
  const parsed = credentialsSchema.safeParse(request.body);
  if (!parsed.success) {
    response.status(400).json({ error: 'Enter a valid email and password' });
    return;
  }
  const user = await UserModel.findOne({ email: parsed.data.email }).select('+passwordHash');
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    response.status(401).json({ error: 'Invalid email or password' });
    return;
  }
  const role = await RoleModel.findById(user.roleId);
  if (!role) {
    response.status(403).json({ error: 'Account role is unavailable' });
    return;
  }
  await startSession(String(user._id), response);
  response.json({ user: {
    id: String(user._id), name: user.name, email: user.email,
    roleId: String(role._id), roleName: role.name, permissions: role.permissions,
    bootstrapAdmin: user.bootstrapAdmin,
  } });
});

authRouter.get('/me', requireAuth, (request, response) => {
  response.json({ user: actorOf(request) });
});

authRouter.patch('/profile', requireAuth, async (request, response) => {
  const parsed = profileSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Enter a valid name and email address' }); return; }
  const actor = actorOf(request);
  const user = await UserModel.findById(actor.id).select('+passwordHash');
  if (!user) { response.status(401).json({ error: 'Please sign in' }); return; }
  if (parsed.data.email !== user.email && (!parsed.data.currentPassword || !(await verifyPassword(parsed.data.currentPassword, user.passwordHash)))) {
    response.status(401).json({ error: 'Enter your current password to change your email address' }); return;
  }
  user.name = parsed.data.name;
  user.email = parsed.data.email;
  try { await user.save(); }
  catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
      response.status(409).json({ error: 'Email already registered' }); return;
    }
    throw error;
  }
  response.json({ user: { ...actor, name: user.name, email: user.email } });
});

authRouter.patch('/password', requireAuth, async (request, response) => {
  const parsed = passwordSchema.safeParse(request.body);
  if (!parsed.success) { response.status(400).json({ error: 'Enter your current password and a new password of at least 8 characters' }); return; }
  const actor = actorOf(request);
  const user = await UserModel.findById(actor.id).select('+passwordHash');
  if (!user) { response.status(401).json({ error: 'Please sign in' }); return; }
  if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
    response.status(401).json({ error: 'Current password is incorrect' }); return;
  }
  if (parsed.data.currentPassword === parsed.data.newPassword) {
    response.status(400).json({ error: 'Choose a different new password' }); return;
  }
  user.passwordHash = await hashPassword(parsed.data.newPassword);
  await user.save();
  await SessionModel.deleteMany({ userId: user._id });
  await startSession(actor.id, response);
  response.json({ message: 'Password updated' });
});

authRouter.post('/logout', async (request, response) => {
  await endSession(request, response);
  response.status(204).send();
});

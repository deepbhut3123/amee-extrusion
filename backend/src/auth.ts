import type { Request, RequestHandler, Response } from 'express';
import { RoleModel } from './models/role.js';
import { SessionModel } from './models/session.js';
import { UserModel } from './models/user.js';
import { hashToken, newSessionToken } from './security.js';
import type { Permissions } from './permissions.js';

export interface Actor {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  permissions: Permissions;
  bootstrapAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      actor?: Actor;
    }
  }
}

function cookieToken(request: Request): string | undefined {
  return request.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith('session='))?.slice(8);
}

export async function currentActor(request: Request): Promise<Actor | null> {
  const token = cookieToken(request);
  if (!token) return null;
  const session = await SessionModel.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await UserModel.findById(session.userId);
  if (!user) return null;
  const role = await RoleModel.findById(user.roleId);
  if (!role) return null;
  return {
    id: String(user._id), name: user.name, email: user.email,
    roleId: String(role._id), roleName: role.name,
    permissions: role.permissions, bootstrapAdmin: user.bootstrapAdmin,
  };
}

export const requireAuth: RequestHandler = async (request, response, next) => {
  const actor = await currentActor(request);
  if (!actor) {
    response.status(401).json({ error: 'Please sign in' });
    return;
  }
  request.actor = actor;
  next();
};

export function actorOf(request: Request): Actor {
  if (!request.actor) throw new Error('Authentication middleware is required');
  return request.actor;
}

const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };

export async function startSession(userId: string, response: Response) {
  const token = newSessionToken();
  await SessionModel.create({ tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) });
  response.cookie('session', token, { ...cookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export async function endSession(request: Request, response: Response) {
  const token = cookieToken(request);
  if (token) await SessionModel.deleteOne({ tokenHash: hashToken(token) });
  response.clearCookie('session', cookieOptions);
}

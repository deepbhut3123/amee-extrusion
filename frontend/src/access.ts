import type { CurrentUser, Resource } from './types';

export function can(user: CurrentUser, resource: Resource, action: 'view' | 'create' | 'update' | 'delete', own = false) {
  const rule = user.permissions[resource];
  if (!rule) return false;
  return action === 'create' ? rule.create : rule[action] && (rule.all || (rule.own && own));
}

export function message(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

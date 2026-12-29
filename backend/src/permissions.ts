import { z } from 'zod';

export const permissionSchema = z.object({
  view: z.boolean(),
  own: z.boolean(),
  all: z.boolean(),
  create: z.boolean(),
  update: z.boolean(),
  delete: z.boolean(),
});

export const permissionsSchema = z.object({
  users: permissionSchema,
  roles: permissionSchema,
  customers: permissionSchema,
  workOrders: permissionSchema,
  jobWork: permissionSchema,
  inHouse: permissionSchema,
});

export type Permission = z.infer<typeof permissionSchema>;
export type Permissions = z.infer<typeof permissionsSchema>;
export type Resource = keyof Permissions;
export type Action = 'view' | 'create' | 'update' | 'delete';

export const menuCatalog: { key: Resource; label: string; description: string }[] = [
  { key: 'users', label: 'Users', description: 'Manage team accounts and role assignments' },
  { key: 'roles', label: 'Roles', description: 'Manage roles and their permission sets' },
  { key: 'customers', label: 'Customers', description: 'Manage customer records' },
  { key: 'workOrders', label: 'Work Orders', description: 'Track orders, slug purchases, production, and dispatch' },
  { key: 'jobWork', label: 'Job work inventory', description: 'Manage stock received for job work' },
  { key: 'inHouse', label: 'In-house inventory', description: 'Manage stock held in house' },
];

export const actionCatalog: { key: keyof Permission; label: string }[] = [
  { key: 'view', label: 'View' },
  { key: 'own', label: 'Own' },
  { key: 'all', label: 'All' },
  { key: 'create', label: 'Create' },
  { key: 'update', label: 'Update' },
  { key: 'delete', label: 'Delete' },
];

const empty: Permission = { view: false, own: false, all: false, create: false, update: false, delete: false };
const full: Permission = { view: true, own: true, all: true, create: true, update: true, delete: true };

export const basicPermissions: Permissions = { users: { ...empty }, roles: { ...empty }, customers: { ...empty }, workOrders: { ...empty }, jobWork: { ...empty }, inHouse: { ...empty } };
export const adminPermissions: Permissions = { users: { ...full }, roles: { ...full }, customers: { ...full }, workOrders: { ...full }, jobWork: { ...full }, inHouse: { ...full } };

export function canAccess(permissions: Permissions, resource: Resource, action: Action, isOwn = false): boolean {
  const rule = permissions[resource];
  if (action === 'create') return rule.create;
  if (!rule[action]) return false;
  return rule.all || (rule.own && isOwn);
}

export function canAssignPermissions(actor: Permissions, target: Permissions): boolean {
  return (Object.keys(target) as Resource[]).every((resource) =>
    (Object.keys(target[resource]) as (keyof Permission)[]).every((key) => !target[resource][key] || actor[resource]?.[key]),
  );
}

export function keepsAdministratorAccess(permissions: Permissions): boolean {
  return permissions.users.view && permissions.users.all
    && permissions.roles.view && permissions.roles.all && permissions.roles.update;
}

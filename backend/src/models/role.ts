import { Schema, Types, model } from 'mongoose';
import { adminPermissions, basicPermissions, type Permissions } from '../permissions.js';

export interface RoleFields {
  name: string;
  permissions: Permissions;
  system: boolean;
  createdBy: Types.ObjectId | null;
}

const ruleSchema = new Schema({
  view: { type: Boolean, required: true },
  own: { type: Boolean, required: true },
  all: { type: Boolean, required: true },
  create: { type: Boolean, required: true },
  update: { type: Boolean, required: true },
  delete: { type: Boolean, required: true },
}, { _id: false });

const roleSchema = new Schema<RoleFields>({
  name: { type: String, required: true, trim: true, unique: true },
  permissions: {
    users: { type: ruleSchema, required: true },
    roles: { type: ruleSchema, required: true },
    customers: { type: ruleSchema, required: true },
    workOrders: { type: ruleSchema, required: true },
    jobWork: { type: ruleSchema, required: true },
    inHouse: { type: ruleSchema, required: true },
  },
  system: { type: Boolean, default: false },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
});

export const RoleModel = model<RoleFields>('Role', roleSchema);

export async function ensureSystemRoles() {
  await RoleModel.updateOne({ name: 'Administrator', system: true }, { $setOnInsert: { permissions: adminPermissions, createdBy: null } }, { upsert: true });
  await RoleModel.updateOne({ name: 'User', system: true }, { $setOnInsert: { permissions: basicPermissions, createdBy: null } }, { upsert: true });
  for (const resource of ['customers', 'workOrders', 'jobWork', 'inHouse'] as const) {
    await RoleModel.updateOne({ name: 'Administrator', system: true, [`permissions.${resource}`]: { $exists: false } }, { $set: { [`permissions.${resource}`]: adminPermissions[resource] } });
    await RoleModel.updateMany({ [`permissions.${resource}`]: { $exists: false } }, { $set: { [`permissions.${resource}`]: basicPermissions[resource] } });
  }
}

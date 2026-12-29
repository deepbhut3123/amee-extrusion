import mongoose from 'mongoose';
import { app } from './app.js';
import { env } from './config/env.js';
import { ensureSystemRoles, RoleModel } from './models/role.js';
import { UserModel } from './models/user.js';
import { InventoryItemModel } from './models/inventoryItem.js';
import { InventoryStockModel } from './models/inventoryStock.js';
import { migrateInventory } from './models/migrateInventory.js';
import { CustomerModel } from './models/customer.js';
import { WorkOrderModel } from './models/workOrder.js';

async function start() {
  await mongoose.connect(env.mongoUri);
  await Promise.all([RoleModel.init(), UserModel.init(), InventoryItemModel.init(), InventoryStockModel.init(), CustomerModel.init(), WorkOrderModel.init()]);
  await migrateInventory();
  await ensureSystemRoles();
  const server = app.listen(env.port, () => {
    console.log(`API listening on http://localhost:${env.port}`);
  });

  const shutdown = () => {
    server.close(() => {
      void mongoose.disconnect().then(() => process.exit(0));
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error: unknown) => {
  console.error('Could not start API:', error);
  process.exitCode = 1;
});

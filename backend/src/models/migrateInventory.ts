import { InventoryItemModel } from './inventoryItem.js';
import { InventoryStockModel } from './inventoryStock.js';

export async function migrateInventory() {
  const legacyItems = await InventoryItemModel.find({ legacyImported: { $ne: true } });
  for (const item of legacyItems) {
    await InventoryStockModel.updateOne({ productId: item._id }, {
      $setOnInsert: { kind: item.kind, productId: item._id, quantity: item.quantity ?? 0, createdBy: item.createdBy },
    }, { upsert: true });
    await InventoryItemModel.updateOne({ _id: item._id }, { $set: { legacyImported: true }, $unset: { quantity: 1 } });
  }
  const stocks = await InventoryStockModel.find().lean();
  if (!stocks.length) return;
  const products = await InventoryItemModel.find({ _id: { $in: stocks.map((stock) => stock.productId) } }).lean();
  const byId = new Map(products.map((product) => [String(product._id), product.kind]));
  for (const stock of stocks) {
    const kind = byId.get(String(stock.productId));
    if (kind && stock.kind !== kind) await InventoryStockModel.updateOne({ _id: stock._id }, { $set: { kind } });
  }
}

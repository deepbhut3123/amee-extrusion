export type Resource = string;
export type PermissionKey = 'view' | 'own' | 'all' | 'create' | 'update' | 'delete';
export type Permission = Record<PermissionKey, boolean>;
export type Permissions = Record<Resource, Permission>;
export interface AccessCatalog {
  menus: { key: string; label: string; description: string }[];
  actions: { key: PermissionKey; label: string }[];
}
export interface CurrentUser { id: string; name: string; email: string; roleId: string; roleName: string; permissions: Permissions; bootstrapAdmin: boolean; }
export interface ManagedUser { id: string; name: string; email: string; roleId: string; roleName: string; createdBy: string | null; bootstrapAdmin: boolean; }
export interface Role { id: string; name: string; permissions: Permissions; system: boolean; createdBy: string | null; }
export interface RoleOption { id: string; name: string; }
export type InventoryKind = 'jobWork' | 'inHouse';
export interface Product { id: string; kind: InventoryKind; name: string; sku: string; unit: string; reference: string; notes: string; createdBy: string; }
export interface ProductOption { id: string; name: string; sku: string; unit: string; }
export interface InventoryItem { id: string; kind: InventoryKind; productId: string; name: string; sku: string; unit: string; quantity: number; createdBy: string; }
export interface Customer { id: string; name: string; phone: string; email: string; address: string; createdBy: string; }
export interface WorkOrderProductOption { id: string; name: string; sku: string; kind: InventoryKind; }
export type ProductionStage = 'extrusion' | 'annealing' | 'lacquering' | 'printing' | 'latexing';
export type WorkOrderMovementType = 'slugPurchase' | 'slugConsumption' | 'production' | ProductionStage | 'dispatch';
export interface WorkOrderMovement { type: WorkOrderMovementType; amount: number; recordedAt: string; recordedBy: string; recordedByName: string; }
export interface WorkOrder {
  id: string; orderNo: string; customerId: string; customerName: string; productId: string; productName: string; productSku: string; productUnit: string;
  kind: InventoryKind; orderedNos: number; dueDate: string | null; notes: string; movements: WorkOrderMovement[]; createdBy: string;
  slugPurchasedKg: number; slugConsumedKg: number; slugBalanceKg: number; stageStock: Record<ProductionStage, number>; producedNos: number; dispatchedNos: number; readyNos: number; pendingNos: number;
  status: 'pending' | 'inProgress' | 'completed';
}

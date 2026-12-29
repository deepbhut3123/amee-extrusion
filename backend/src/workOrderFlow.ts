import type { MovementType, WorkOrderMovement } from './models/workOrder.js';

export function orderProgress(orderedNos: number, movements: Pick<WorkOrderMovement, 'type' | 'amount'>[]) {
  const sum = (type: MovementType) => movements.filter((movement) => movement.type === type).reduce((total, movement) => total + movement.amount, 0);
  const slugPurchasedKg = Math.round(sum('slugPurchase') * 1000) / 1000;
  const slugConsumedKg = Math.round(sum('slugConsumption') * 1000) / 1000;
  const producedNos = sum('production');
  const dispatchedNos = sum('dispatch');
  return {
    slugPurchasedKg,
    slugConsumedKg,
    slugBalanceKg: Math.max(0, Math.round((slugPurchasedKg - slugConsumedKg) * 1000) / 1000),
    producedNos,
    dispatchedNos,
    readyNos: Math.max(0, producedNos - dispatchedNos),
    pendingNos: Math.max(0, orderedNos - dispatchedNos),
    status: dispatchedNos >= orderedNos ? 'completed' : movements.length ? 'inProgress' : 'pending',
  } as const;
}

export function movementError(type: MovementType, amount: number, orderedNos: number, movements: Pick<WorkOrderMovement, 'type' | 'amount'>[]) {
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter an amount greater than zero';
  if (['production', 'dispatch'].includes(type) && !Number.isSafeInteger(amount)) return 'Tube quantity must be a whole number';
  if (['slugPurchase', 'slugConsumption'].includes(type) && Math.abs(Math.round(amount * 1000) - amount * 1000) > 0.000001) return 'Slug weight can have up to three decimal places';
  const progress = orderProgress(orderedNos, movements);
  if (type === 'slugConsumption' && amount > progress.slugBalanceKg + 0.000001) return 'Slug consumption exceeds purchased slug balance';
  if (type === 'dispatch' && amount > progress.readyNos) return 'Dispatch exceeds produced tubes ready to send';
  if (type === 'dispatch' && amount > progress.pendingNos) return 'Dispatch exceeds remaining order quantity';
  return null;
}

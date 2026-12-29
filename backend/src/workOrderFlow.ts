import type { MovementType, ProductionStage, WorkOrderMovement } from './models/workOrder.js';

export const productionStages: ProductionStage[] = ['extrusion', 'annealing', 'lacquering', 'printing', 'latexing'];
export const stageLabels: Record<ProductionStage, string> = {
  extrusion: 'Extrusion', annealing: 'Annealing', lacquering: 'Lacquering', printing: 'Printing', latexing: 'Latexing',
};

export function orderProgress(orderedNos: number, movements: Pick<WorkOrderMovement, 'type' | 'amount'>[]) {
  const sum = (type: MovementType) => movements.filter((movement) => movement.type === type).reduce((total, movement) => total + movement.amount, 0);
  const slugPurchasedKg = Math.round(sum('slugPurchase') * 1000) / 1000;
  const slugConsumedKg = Math.round(sum('slugConsumption') * 1000) / 1000;
  const legacyFinishedNos = sum('production');
  const stageStock: Record<ProductionStage, number> = {
    extrusion: sum('extrusion') - sum('annealing'),
    annealing: sum('annealing') - sum('lacquering'),
    lacquering: sum('lacquering') - sum('printing'),
    printing: sum('printing') - sum('latexing'),
    latexing: legacyFinishedNos + sum('latexing') - sum('dispatch'),
  };
  const producedNos = legacyFinishedNos + sum('extrusion');
  const dispatchedNos = sum('dispatch');
  return {
    slugPurchasedKg,
    slugConsumedKg,
    slugBalanceKg: Math.max(0, Math.round((slugPurchasedKg - slugConsumedKg) * 1000) / 1000),
    stageStock,
    producedNos,
    dispatchedNos,
    readyNos: stageStock.latexing,
    pendingNos: Math.max(0, orderedNos - dispatchedNos),
    status: dispatchedNos >= orderedNos ? 'completed' : movements.length ? 'inProgress' : 'pending',
  } as const;
}

export function movementError(type: MovementType, amount: number, orderedNos: number, movements: Pick<WorkOrderMovement, 'type' | 'amount'>[]) {
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter an amount greater than zero';
  if (type === 'production') return 'Use the Extrusion stage for new tube production';
  if (!['slugPurchase', 'slugConsumption'].includes(type) && !Number.isSafeInteger(amount)) return 'Tube quantity must be a whole number';
  if (['slugPurchase', 'slugConsumption'].includes(type) && Math.abs(Math.round(amount * 1000) - amount * 1000) > 0.000001) return 'Slug weight can have up to three decimal places';
  const progress = orderProgress(orderedNos, movements);
  if (type === 'slugConsumption' && amount > progress.slugBalanceKg + 0.000001) return 'Slug consumption exceeds purchased slug balance';
  const stages = productionStages;
  const index = stages.indexOf(type as ProductionStage);
  if (index > 0) {
    const previous = stages[index - 1];
    if (amount > progress.stageStock[previous]) return `${stageLabels[previous]} has only ${progress.stageStock[previous]} tubes available`;
  }
  if (type === 'dispatch' && amount > progress.readyNos) return 'Dispatch exceeds finished tubes after Latexing';
  if (type === 'dispatch' && amount > progress.pendingNos) return 'Dispatch exceeds remaining order quantity';
  return null;
}

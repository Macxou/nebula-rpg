import { BIG_ZERO, addBigValues, bigValue, compareBigValues, multiplyBigValues, subtractBigValues, type BigValue } from "../combat/bigValue";
import type { ClassId } from "../../content/classes/catalog";

/** Resource rules are content data. Costs, pools and regeneration stay class-specific. */
export interface ClassResourceDefinition {
  classId: ClassId;
  id: string;
  name: string;
  maximum: BigValue;
  initial: BigValue;
  regenerationPerSecond: BigValue;
  gainOnDamage?: BigValue;
}

export interface ClassResourcePool {
  current: BigValue;
  maximum: BigValue;
  regenerationPerSecond: BigValue;
  gainOnDamage?: BigValue;
}

export type ClassResourceState = Partial<Record<ClassId, ClassResourcePool>>;

export const classResourceCatalog: readonly ClassResourceDefinition[] = [
  { classId: "arcanist", id: "astral-energy", name: "Énergie astrale", maximum: bigValue(100), initial: bigValue(100), regenerationPerSecond: bigValue(5) },
  { classId: "technomancer", id: "technological-charge", name: "Charge technologique", maximum: bigValue(100), initial: bigValue(60), regenerationPerSecond: bigValue(3) },
  { classId: "guardian", id: "combat-rage", name: "Rage de combat", maximum: bigValue(100), initial: bigValue(0), regenerationPerSecond: bigValue(0.5), gainOnDamage: bigValue(12) }
];

function validatePool(pool: ClassResourcePool): void {
  if (compareBigValues(pool.maximum, BIG_ZERO) <= 0 ||
      compareBigValues(pool.current, BIG_ZERO) < 0 ||
      compareBigValues(pool.current, pool.maximum) > 0 ||
      compareBigValues(pool.regenerationPerSecond, BIG_ZERO) < 0 ||
      (pool.gainOnDamage !== undefined && compareBigValues(pool.gainOnDamage, BIG_ZERO) < 0)) {
    throw new RangeError("Class resource pool values are invalid");
  }
}

export function createClassResourceState(
  classIds: readonly ClassId[],
  definitions: readonly ClassResourceDefinition[] = classResourceCatalog
): ClassResourceState {
  const state: ClassResourceState = {};
  for (const classId of classIds) {
    if (state[classId]) throw new Error("Duplicate class resource pool: " + classId);
    const definition = definitions.find(item => item.classId === classId);
    if (!definition) throw new Error("Missing resource definition for class: " + classId);
    const pool = {
      current: definition.initial,
      maximum: definition.maximum,
      regenerationPerSecond: definition.regenerationPerSecond,
      gainOnDamage: definition.gainOnDamage
    };
    validatePool(pool);
    state[classId] = pool;
  }
  return state;
}

export function ensureClassResourcePools(
  state: ClassResourceState,
  classIds: readonly ClassId[],
  definitions: readonly ClassResourceDefinition[] = classResourceCatalog
): ClassResourceState {
  let next = state;
  for (const classId of classIds) {
    const existing = next[classId];
    if (existing) {
      const definition = definitions.find(item => item.classId === classId);
      if (existing.gainOnDamage === undefined && definition?.gainOnDamage !== undefined) {
        if (next === state) next = { ...state };
        next = { ...next, [classId]: { ...existing, gainOnDamage: definition.gainOnDamage } };
      }
      continue;
    }
    const pool = createClassResourceState([classId], definitions)[classId]!;
    if (next === state) next = { ...state };
    next = { ...next, [classId]: pool };
  }
  return next;
}

export function regenerateClassResources(
  state: ClassResourceState,
  elapsedMs: number,
  multiplierByClass: Partial<Record<ClassId, number>> = {}
): ClassResourceState {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new RangeError("Resource elapsed time must be finite and non-negative");
  if (elapsedMs === 0) return state;
  let changed = false;
  const next = { ...state };
  for (const [classId, pool] of Object.entries(state) as [ClassId, ClassResourcePool][]) {
    validatePool(pool);
    const multiplier = multiplierByClass[classId] ?? 1;
    if (!Number.isFinite(multiplier) || multiplier < 0) throw new RangeError("Resource regeneration multiplier must be finite and non-negative");
    if (multiplier === 0 || pool.regenerationPerSecond.mantissa === 0) continue;
    const gain = multiplyBigValues(multiplyBigValues(pool.regenerationPerSecond, bigValue(multiplier)), bigValue(elapsedMs / 1000));
    const current = addBigValues(pool.current, gain);
    const bounded = compareBigValues(current, pool.maximum) > 0 ? pool.maximum : current;
    if (bounded !== pool.current) {
      next[classId] = { ...pool, current: bounded };
      changed = true;
    }
  }
  return changed ? next : state;
}

export function spendClassResource(
  state: ClassResourceState,
  classId: ClassId,
  amount: BigValue
): ClassResourceState {
  if (compareBigValues(amount, BIG_ZERO) < 0) throw new RangeError("Resource cost cannot be negative");
  const pool = state[classId];
  if (!pool) throw new Error("Class resource pool is unavailable: " + classId);
  validatePool(pool);
  if (compareBigValues(pool.current, amount) < 0) throw new Error("Insufficient class resource: " + classId);
  return { ...state, [classId]: { ...pool, current: subtractBigValues(pool.current, amount) } };
}

export function gainClassResource(
  state: ClassResourceState,
  classId: ClassId,
  amount: BigValue
): ClassResourceState {
  if (compareBigValues(amount, BIG_ZERO) < 0) throw new RangeError("Resource gain cannot be negative");
  const pool = state[classId];
  if (!pool) throw new Error("Class resource pool is unavailable: " + classId);
  validatePool(pool);
  const current = addBigValues(pool.current, amount);
  return { ...state, [classId]: { ...pool, current: compareBigValues(current, pool.maximum) > 0 ? pool.maximum : current } };
}

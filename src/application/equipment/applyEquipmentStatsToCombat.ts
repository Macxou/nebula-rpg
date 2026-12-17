import { bigValue, bigValueRatioToNumber, bigValueToFiniteNumber, multiplyBigValues } from "../../domain/combat/bigValue";
import { changeAttackSpeed, normalizeCombatState, type CombatState, type PersistedCombatState } from "../../domain/combat/combat";
import { calculateCharacterStats, type EquipmentState } from "../../domain/equipment/equipment";
import { equipmentCatalog } from "../../content/items/catalog";
import type { ClassId } from "../../content/classes/catalog";

const BASE_CHARACTER_STATS = {
  attackDamage: bigValue(42),
  maxHealth: bigValue(120),
  attackSpeed: bigValue("1.25")
};

/** Applies equipment bonuses without narrowing health or damage to JS Number. */
export function applyEquipmentStatsToCombat(
  combat: PersistedCombatState,
  equipment: EquipmentState,
  activeClassIds: readonly ClassId[]
): CombatState {
  const normalizedCombat = normalizeCombatState(combat);
  const compatibleEquipment = {
    ...equipment,
    equippedBySlot: Object.fromEntries(
      Object.entries(equipment.equippedBySlot).filter(([, instanceId]) => {
        if (!instanceId) return false;
        const owned = equipment.items.find(item => item.instanceId === instanceId);
        if (!owned) return false;
        const definition = equipmentCatalog.find(item => item.id === owned.definitionId);
        return !!definition && (
          !definition.classRestrictions?.length ||
          definition.classRestrictions.some(classId => activeClassIds.includes(classId))
        );
      })
    )
  };
  const stats = calculateCharacterStats(BASE_CHARACTER_STATS, compatibleEquipment, equipmentCatalog);
  const attacksPerSecond = bigValueToFiniteNumber(stats.attackSpeed);
  const hpRatio = normalizedCombat.playerMaxHp.mantissa > 0
    ? bigValueRatioToNumber(normalizedCombat.playerHp, normalizedCombat.playerMaxHp)
    : 1;
  const adjustedCadence = changeAttackSpeed(normalizedCombat, attacksPerSecond);
  return {
    ...adjustedCadence,
    playerDamage: stats.attackDamage,
    playerMaxHp: stats.maxHealth,
    playerHp: multiplyBigValues(stats.maxHealth, bigValue(Math.max(0, Math.min(1, hpRatio))))
  };
}

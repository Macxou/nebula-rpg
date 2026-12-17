import { bigValue, bigValueToFiniteNumber } from "../../domain/combat/bigValue";
import { changeAttackSpeed, type CombatState } from "../../domain/combat/combat";
import { calculateCharacterStats, type EquipmentState } from "../../domain/equipment/equipment";
import { equipmentCatalog } from "../../content/items/catalog";
import type { ClassId } from "../../content/classes/catalog";

const BASE_CHARACTER_STATS = {
  attackDamage: bigValue(42),
  maxHealth: bigValue(120),
  attackSpeed: bigValue("1.25")
};

/** Applies derived equipment stats while preserving current HP ratio and attack-cycle progress. */
export function applyEquipmentStatsToCombat(
  combat: CombatState,
  equipment: EquipmentState,
  activeClassIds: readonly ClassId[]
): CombatState {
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
  const playerDamage = bigValueToFiniteNumber(stats.attackDamage);
  const playerMaxHp = bigValueToFiniteNumber(stats.maxHealth);
  const attacksPerSecond = bigValueToFiniteNumber(stats.attackSpeed);
  const hpRatio = combat.playerMaxHp > 0 ? combat.playerHp / combat.playerMaxHp : 1;
  const adjustedCadence = changeAttackSpeed(combat, attacksPerSecond);
  return {
    ...adjustedCadence,
    playerDamage,
    playerMaxHp,
    playerHp: Math.min(playerMaxHp, Math.max(0, playerMaxHp * hpRatio))
  };
}

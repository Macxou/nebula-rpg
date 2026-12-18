import { type CombatState, type PersistedCombatState } from "../../domain/combat/combat";
import { isCombatEventState } from "../../domain/combat/events";
import { isWorldState, type WorldState } from "../../domain/world/world";
import { enemyCatalog, zoneCatalog } from "../../content/world/zones";
import { type SkillCombatState } from "../../domain/skills/skillCombat";
import { type CharacterState } from "../../domain/character/character";
import { classCatalog } from "../../content/classes/catalog";
import { summonCatalog } from "../../domain/summons/summons";
import { type EquipmentState } from "../../domain/equipment/equipment";
import { type LootState } from "../../domain/loot/loot";
import { bigValue, type BigValue } from "../../domain/combat/bigValue";

interface LegacyCombatState {
  elapsedMs: number;
  playerHp: number;
  playerMaxHp: number;
  enemyHp: number;
  enemyMaxHp: number;
  playerDamage: number;
  enemyDamage: number;
  attacksPerSecond: number;
  nextAttackAtMs: number;
  attackCount: number;
  defeated: boolean;
}
interface LegacyGameSaveState {
  combat: LegacyCombatState;
  character: CharacterState;
}
interface EquipmentGameSaveState extends LegacyGameSaveState {
  inventory: EquipmentState;
}
interface LootGameSaveState extends EquipmentGameSaveState {
  loot: LootState;
}
interface PreviousGameSaveState {
  combat: PersistedCombatState;
  character: CharacterState;
  inventory: EquipmentState;
  loot: LootState;
}
interface SkillGameSaveState extends PreviousGameSaveState {
  skillCombat: SkillCombatState;
}
interface WorldGameSaveState extends SkillGameSaveState {
  world: WorldState;
}
export interface GameSaveState extends WorldGameSaveState {
  pendingOfflineMs: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function isCounter(value: unknown, allowZero: boolean): boolean {
  if (typeof value === "number") return Number.isSafeInteger(value) && value >= 0 && (allowZero || value > 0);
  if (typeof value === "string") return (allowZero ? /^[0-9]+$/ : /^[1-9][0-9]*$/).test(value);
  return false;
}

export function isLegacyGameSaveState(value: unknown): value is LegacyGameSaveState {
  if (!isRecord(value) || !isRecord(value.combat) || !isRecord(value.character)) return false;
  const combat = value.combat;
  const character = value.character;
  return ["elapsedMs", "playerHp", "playerMaxHp", "enemyHp", "enemyMaxHp", "playerDamage", "enemyDamage", "attacksPerSecond", "nextAttackAtMs"]
    .every(key => typeof combat[key] === "number" && Number.isFinite(combat[key])) &&
    typeof combat.attackCount === "number" && Number.isSafeInteger(combat.attackCount) && combat.attackCount >= 0 &&
    typeof combat.defeated === "boolean" &&
    typeof character.level === "number" &&
    Number.isInteger(character.level) &&
    character.level >= 1 &&
    Array.isArray(character.unlockedClassIds) &&
    isRecord(character.experience) &&
    typeof character.experience.mantissa === "number" &&
    typeof character.experience.exponent === "number" &&
    isRecord(character.classProgress) &&
    isRecord(character.builds) &&
    typeof character.activeBuildId === "string";
}

export function isEquipmentGameSaveState(value: unknown): value is EquipmentGameSaveState {
  return isRecord(value) &&
    isLegacyGameSaveState(value) &&
    isRecord(value["inventory"]) &&
    Array.isArray(value["inventory"].items) &&
    value["inventory"].items.every(item => isRecord(item) &&
      typeof item.instanceId === "string" && typeof item.definitionId === "string" &&
      (item.upgradeLevel === undefined || (Number.isSafeInteger(item.upgradeLevel) && (item.upgradeLevel as number) >= 0 && (item.upgradeLevel as number) < Number.MAX_SAFE_INTEGER)) &&
      (item.affixes === undefined || (Array.isArray(item.affixes) && item.affixes.every(affix =>
        isRecord(affix) && typeof affix.id === "string" && typeof affix.name === "string" &&
        ["attackDamage", "maxHealth", "attackSpeed", "summonAdditionalCount", "summonCountMultiplier", "summonHealthMultiplier", "summonDamageMultiplier", "summonDefenseMultiplier", "summonAttackSpeedMultiplier"].includes(String(affix.stat)) && isBigValue(affix.value) &&
        (affix.exactIntegerValue === undefined || (typeof affix.exactIntegerValue === "string" &&
          ((affix.stat === "summonAdditionalCount" && /^(0|[1-9]\d*)$/.test(affix.exactIntegerValue)) ||
           (affix.stat === "summonCountMultiplier" && /^[1-9]\d*$/.test(affix.exactIntegerValue)))))
      )))) &&
    isRecord(value["inventory"].equippedBySlot);
}
export function isLootGameSaveState(value: unknown): value is LootGameSaveState {
  if (!isRecord(value) || !isEquipmentGameSaveState(value)) return false;
  const loot = (value as Record<string, unknown>)["loot"];
  return isLootState(loot);
}
function isLootState(value: unknown): value is LootState {
  return isRecord(value) &&
    Array.isArray(value.drops) &&
    isRecord(value.credits) &&
    typeof value.credits.mantissa === "number" &&
    Number.isFinite(value.credits.mantissa) &&
    Number.isSafeInteger(value.credits.exponent) &&
    Number.isSafeInteger(value.nextDropSequence) &&
    (value.nextDropSequence as number) >= 1 &&
    value.drops.every(drop => isRecord(drop) &&
      typeof drop.instanceId === "string" &&
      typeof drop.definitionId === "string" &&
      typeof drop.sourceId === "string" &&
      Number.isSafeInteger(drop.obtainedAtSequence) &&
      (drop.recycled === undefined || typeof drop.recycled === "boolean") &&
      (drop.recycleCreditsAwarded === undefined || isBigValue(drop.recycleCreditsAwarded))) &&
    (value.autoRecycleEnabled === undefined || typeof value.autoRecycleEnabled === "boolean") &&
    (value.autoRecycleCommon === undefined || typeof value.autoRecycleCommon === "boolean") &&
    (value.autoRecycleUncommon === undefined || typeof value.autoRecycleUncommon === "boolean") &&
    (value.autoDismantleInferiorEnabled === undefined || typeof value.autoDismantleInferiorEnabled === "boolean") &&
    (value.dismantleRarities === undefined || (Array.isArray(value.dismantleRarities) &&
      value.dismantleRarities.every(rarity => ["common", "uncommon", "rare", "epic", "legendary", "mythic", "transcendent"].includes(String(rarity))))) &&
    (value.recycledItems === undefined || (Array.isArray(value.recycledItems) && value.recycledItems.every(item =>
      isRecord(item) && typeof item.instanceId === "string" && typeof item.definitionId === "string" &&
      ["common", "uncommon", "rare", "epic", "legendary", "mythic", "transcendent"].includes(String(item.rarity)) &&
      isBigValue(item.creditsAwarded) && typeof item.sourceId === "string" &&
      Number.isSafeInteger(item.recycledAtSequence)
    )));
}
function isBigValue(value: unknown): value is BigValue {
  return isRecord(value) &&
    typeof value.mantissa === "number" &&
    Number.isFinite(value.mantissa) &&
    Number.isSafeInteger(value.exponent);
}
function isBigCombatGameSaveState(value: unknown): value is PreviousGameSaveState {
  if (!isRecord(value) || !isRecord(value.combat)) return false;
  const combat = value.combat;
  return ["elapsedMs", "attacksPerSecond", "nextAttackAtMs"]
    .every(key => typeof combat[key] === "number" && Number.isFinite(combat[key])) &&
    isCounter(combat.attackCount, true) &&
    typeof combat.defeated === "boolean" &&
    ["playerHp", "playerMaxHp", "enemyHp", "enemyMaxHp", "playerDamage", "enemyDamage"]
      .every(key => isBigValue(combat[key]));
}
export function isPreviousGameSaveState(value: unknown): value is PreviousGameSaveState {
  if (!isRecord(value) || !isBigCombatGameSaveState(value)) return false;
  const record = value as Record<string, unknown>;
  return isRecord(record.inventory) &&
    Array.isArray(record.inventory.items) &&
    isRecord(record.inventory.equippedBySlot) &&
    isLootState(record.loot);
}
function isSkillCombatState(value: unknown): value is SkillCombatState {
  return isRecord(value) &&
    isBigValue(value.resource) &&
    isBigValue(value.maxResource) &&
    isBigValue(value.regenerationPerSecond) &&
    isBigValue(value.shield) &&
    isRecord(value.nextReadyAtBySkill) &&
    Object.values(value.nextReadyAtBySkill).every(item => typeof item === "number" && Number.isFinite(item) && item >= 0) &&
    typeof value.shieldExpiresAtMs === "number" && Number.isFinite(value.shieldExpiresAtMs) &&
    typeof value.enemyAttacksPerSecond === "number" && Number.isFinite(value.enemyAttacksPerSecond) && value.enemyAttacksPerSecond > 0 &&
    typeof value.nextEnemyAttackAtMs === "number" && Number.isFinite(value.nextEnemyAttackAtMs) &&
    typeof value.playerDefeated === "boolean" &&
    isCounter(value.eventSequence, false) &&
    isCounter(value.enemyAttackCount, true) &&
    isCounter(value.skillCastCount, true) &&
    typeof value.started === "boolean" &&
    (value.bossPhaseId === undefined || typeof value.bossPhaseId === "string") &&
    (value.bossPhaseDamageMultiplier === undefined || (typeof value.bossPhaseDamageMultiplier === "number" && Number.isFinite(value.bossPhaseDamageMultiplier) && value.bossPhaseDamageMultiplier > 0)) &&
    (value.bossPhaseAttackSpeedMultiplier === undefined || (typeof value.bossPhaseAttackSpeedMultiplier === "number" && Number.isFinite(value.bossPhaseAttackSpeedMultiplier) && value.bossPhaseAttackSpeedMultiplier > 0)) &&
    (value.bossPhaseDamageTakenMultiplier === undefined || (typeof value.bossPhaseDamageTakenMultiplier === "number" && Number.isFinite(value.bossPhaseDamageTakenMultiplier) && value.bossPhaseDamageTakenMultiplier > 0)) &&
    (value.nextScheduledHitSequence === undefined || (typeof value.nextScheduledHitSequence === "string" && /^[1-9]\d*$/.test(value.nextScheduledHitSequence))) &&
    (value.scheduledHits === undefined || (Array.isArray(value.scheduledHits) && value.scheduledHits.every(hit =>
      isRecord(hit) && typeof hit.id === "string" && /^[1-9]\d*$/.test(hit.id) &&
      typeof hit.skillId === "string" && typeof hit.remainingHits === "string" && /^[1-9]\d*$/.test(hit.remainingHits) &&
      typeof hit.nextAtMs === "number" && Number.isFinite(hit.nextAtMs) && hit.nextAtMs >= 0 &&
      typeof hit.intervalMs === "number" && Number.isFinite(hit.intervalMs) && hit.intervalMs > 0 &&
      isBigValue(hit.damage) && hit.damage.mantissa >= 0
    ))) &&
    (value.eventState === undefined || (isCombatEventState(value.eventState) && isRecord(value.eventState.targets.enemy))) &&
    (value.criticalChance === undefined ||
      (typeof value.criticalChance === "number" && Number.isFinite(value.criticalChance) && value.criticalChance >= 0 && value.criticalChance <= 1)) &&
    (value.criticalMultiplier === undefined ||
      (isBigValue(value.criticalMultiplier) && value.criticalMultiplier.mantissa > 0)) &&
    (value.criticalRandomState === undefined ||
      (Number.isInteger(value.criticalRandomState) && (value.criticalRandomState as number) >= 0 && (value.criticalRandomState as number) <= 0xFFFFFFFF)) &&
    (value.enemyDamageMultiplier === undefined ||
      (typeof value.enemyDamageMultiplier === "number" && Number.isFinite(value.enemyDamageMultiplier) && value.enemyDamageMultiplier > 0)) &&
    (value.enemyDamageReductionExpiresAtMs === undefined ||
      (typeof value.enemyDamageReductionExpiresAtMs === "number" && Number.isFinite(value.enemyDamageReductionExpiresAtMs) && value.enemyDamageReductionExpiresAtMs >= 0)) &&
    (value.classResources === undefined || (isRecord(value.classResources) && Object.values(value.classResources).every(pool =>
      isRecord(pool) && isBigValue(pool.current) && isBigValue(pool.maximum) && isBigValue(pool.regenerationPerSecond) &&
      pool.current.mantissa >= 0 && pool.maximum.mantissa > 0 && pool.regenerationPerSecond.mantissa >= 0 &&
      (pool.gainOnDamage === undefined || isBigValue(pool.gainOnDamage) && pool.gainOnDamage.mantissa >= 0)
    ))) &&
    (value.nextSummonSequence === undefined || (typeof value.nextSummonSequence === "string" && /^[1-9]\d*$/.test(value.nextSummonSequence))) &&
    (value.summons === undefined || (Array.isArray(value.summons) && value.summons.every(group =>
      isRecord(group) && typeof group.instanceId === "string" && typeof group.definitionId === "string" &&
      typeof group.classId === "string" && classCatalog.some(item => item.id === group.classId) &&
      typeof group.count === "string" && /^[1-9]\d*$/.test(group.count) &&
      isRecord(group.statsPerUnit) && isBigValue(group.statsPerUnit.health) && isBigValue(group.statsPerUnit.damage) &&
      isBigValue(group.statsPerUnit.defense) &&
      (group.currentHealth === undefined || (isBigValue(group.currentHealth) && group.currentHealth.mantissa > 0)) &&
      (group.aggroPriority === undefined || (typeof group.aggroPriority === "number" && Number.isFinite(group.aggroPriority) && group.aggroPriority >= 0)) &&
      typeof group.statsPerUnit.attacksPerSecond === "number" &&
      Number.isFinite(group.statsPerUnit.attacksPerSecond) && group.statsPerUnit.attacksPerSecond > 0 &&
      isBigValue(group.aggregateHealth) && isBigValue(group.aggregateDamagePerAttack) &&
      typeof group.nextAttackAtMs === "number" && Number.isFinite(group.nextAttackAtMs) && group.nextAttackAtMs >= 0 &&
      (group.expiresAtMs === undefined || (typeof group.expiresAtMs === "number" && Number.isFinite(group.expiresAtMs) && group.expiresAtMs >= 0)) &&
      summonCatalog.some(definition => definition.id === group.definitionId && definition.classId === group.classId)
    )));
}
export function isSkillGameSaveState(value: unknown): value is SkillGameSaveState {
  if (!isPreviousGameSaveState(value)) return false;
  return isSkillCombatState((value as unknown as Record<string, unknown>).skillCombat);
}
export function isWorldGameSaveState(value: unknown): value is WorldGameSaveState {
  if (!isSkillGameSaveState(value)) return false;
  return isWorldState((value as unknown as Record<string, unknown>).world, zoneCatalog, enemyCatalog);
}
export function isGameSaveState(value: unknown): value is GameSaveState {
  if (!isWorldGameSaveState(value)) return false;
  const pending = (value as unknown as Record<string, unknown>).pendingOfflineMs;
  return typeof pending === "number" && Number.isFinite(pending) && pending >= 0;
}
export interface PortableSaveEnvelope {
  format: "nebula-rpg-save";
  schemaVersion: number;
  savedAt: number;
  state: unknown;
}
export function isPortableSaveEnvelope(value: unknown): value is PortableSaveEnvelope {
  if (!isRecord(value) || value.format !== "nebula-rpg-save" ||
      !Number.isInteger(value.schemaVersion) || typeof value.savedAt !== "number" ||
      !Number.isFinite(value.savedAt) || value.savedAt < 0) return false;
  switch (value.schemaVersion) {
    case 1: return isLegacyGameSaveState(value.state);
    case 2: return isEquipmentGameSaveState(value.state);
    case 3: return isLootGameSaveState(value.state);
    case 4: return isPreviousGameSaveState(value.state);
    case 5: return isSkillGameSaveState(value.state);
    case 6: return isWorldGameSaveState(value.state);
    case 7:
    case 8:
    case 9:
    case 10: return isGameSaveState(value.state);
    default: return false;
  }
}
export function migrateLegacyCombat(combat: LegacyCombatState): CombatState {
  return {
    ...combat,
    playerHp: bigValue(combat.playerHp),
    playerMaxHp: bigValue(combat.playerMaxHp),
    enemyHp: bigValue(combat.enemyHp),
    enemyMaxHp: bigValue(combat.enemyMaxHp),
    playerDamage: bigValue(combat.playerDamage),
    enemyDamage: bigValue(combat.enemyDamage),
    attackCount: BigInt(combat.attackCount).toString()
  };
}


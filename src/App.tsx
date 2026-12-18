import { useEffect, useRef, useState } from "react";
import { createArena, updateArena } from "./rendering/arena";
import { createCombatState, type CombatState, type PersistedCombatState } from "./domain/combat/combat";
import { isCombatEventState } from "./domain/combat/events";
import { createWorldState, getCurrentEnemy, unlockAvailableZones, selectZone, advanceWorldEncounter, selectRandomEnemyInSameTier, isWorldState, type WorldState } from "./domain/world/world";
import { enemyCatalog, zoneCatalog } from "./content/world/zones";
import { advanceCombatWithSkills, createSkillCombatState, ensureSkillCombatResources, DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS, type SkillCombatState, type CombatSpecializationModifiers } from "./domain/skills/skillCombat";
import { classSkillCatalog, getSkillsForBuild } from "./content/classes/classSkills";
import { addBigValues, bigValue, bigValueRatioToNumber, formatBigValue, subtractBigValues, type BigValue } from "./domain/combat/bigValue";
import { simulateOfflineProgress, type OfflineProgressReport } from "./application/progression/offlineProgression";
import { createCharacterState, getMaxActiveClasses, setBuildClasses, setBuildSkillSlots, selectSpecialization, unlockAvailableClasses, unlockAvailableSpecializations, type CharacterState } from "./domain/character/character";
import { combineCombatModifiers, getAvailablePassivePoints, getBuildPassiveModifiers, getBuildProcDefinitions, getBuildSummonModifiers, setBuildPassives } from "./domain/character/passives";
import { getBuildClassModifiers } from "./domain/character/classSynergies";
import { classPassiveCatalog } from "./content/classes/classPassives";
import { classCatalog, type ClassId } from "./content/classes/catalog";
import { classResourceCatalog } from "./domain/character/classResources";
import { combineSummonScalingModifiers, summonCatalog } from "./domain/summons/summons";
import { getExperienceProgress, levelForExperience } from "./domain/progression/experience";
import { grantCombatExperienceRewards } from "./domain/progression/combatRewards";
import { createLootState, compareOwnedEquipment, getRecycleValue, recycleOwnedItems, rollLoot, type LootState } from "./domain/loot/loot";

import {
  equipItem, getEquipmentBonuses, getEquipmentSummonModifiers, unequipItem,
  type EquipmentSlot, type EquipmentState, type EquipmentStat, type ItemRarity
} from "./domain/equipment/equipment";
import { affixCatalog, createStarterEquipmentState, equipmentCatalog, lootTableCatalog } from "./content/items/catalog";
import { applyEquipmentStatsToCombat } from "./application/equipment/applyEquipmentStatsToCombat";
import { createIndexedDbSaveRepository, type SaveRepository } from "./infrastructure/persistence/indexedDbSaveRepository";

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  weapon: "Arme", head: "Tête", chest: "Torse", hands: "Mains",
  legs: "Jambes", feet: "Pieds", amulet: "Amulette", ring: "Anneau"
};
const RARITY_LABELS: Record<ItemRarity, string> = {
  common: "COMMUN", uncommon: "INHABITUEL", rare: "RARE", epic: "ÉPIQUE", legendary: "LÉGENDAIRE"
};
const ENEMY_RARITY_LABELS: Record<string, string> = {
  normal: "NORMAL", elite: "ÉLITE", boss: "BOSS"
};
function formatDecimal(value: number, fractionDigits = 2): string {
  return new Intl.NumberFormat("fr-FR", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits
  }).format(value);
}
function pluralize(count: number, singular: string, plural: string): string {
  return count + " " + (count === 1 ? singular : plural);
}
function enemyNameById(sourceId: string): string {
  return enemyCatalog.find(enemy => enemy.id === sourceId)?.name
    ?? zoneCatalog.find(zone => zone.id === sourceId)?.name
    ?? "Source inconnue";
}

const EQUIPMENT_STAT_LABELS: Record<EquipmentStat, string> = {
  attackDamage: "ATTAQUE",
  maxHealth: "PV",
  attackSpeed: "VITESSE",
  summonAdditionalCount: "INVOCATIONS",
  summonCountMultiplier: "MULTIPLICATEUR D'INVOCATIONS",
  summonHealthMultiplier: "PV DES INVOCATIONS",
  summonDamageMultiplier: "DÉGÂTS DES INVOCATIONS",
  summonDefenseMultiplier: "DÉFENSE DES INVOCATIONS",
  summonAttackSpeedMultiplier: "CADENCE DES INVOCATIONS"
};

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
interface GameSaveState extends WorldGameSaveState {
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

function isLegacyGameSaveState(value: unknown): value is LegacyGameSaveState {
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

function isEquipmentGameSaveState(value: unknown): value is EquipmentGameSaveState {
  return isRecord(value) &&
    isLegacyGameSaveState(value) &&
    isRecord(value["inventory"]) &&
    Array.isArray(value["inventory"].items) &&
    value["inventory"].items.every(item => isRecord(item) &&
      typeof item.instanceId === "string" && typeof item.definitionId === "string" &&
      (item.affixes === undefined || (Array.isArray(item.affixes) && item.affixes.every(affix =>
        isRecord(affix) && typeof affix.id === "string" && typeof affix.name === "string" &&
        ["attackDamage", "maxHealth", "attackSpeed", "summonAdditionalCount", "summonCountMultiplier", "summonHealthMultiplier", "summonDamageMultiplier", "summonDefenseMultiplier", "summonAttackSpeedMultiplier"].includes(String(affix.stat)) && isBigValue(affix.value) &&
        (affix.exactIntegerValue === undefined || (typeof affix.exactIntegerValue === "string" &&
          ((affix.stat === "summonAdditionalCount" && /^(0|[1-9]\d*)$/.test(affix.exactIntegerValue)) ||
           (affix.stat === "summonCountMultiplier" && /^[1-9]\d*$/.test(affix.exactIntegerValue)))))
      )))) &&
    isRecord(value["inventory"].equippedBySlot);
}
function isLootGameSaveState(value: unknown): value is LootGameSaveState {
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
    (value.recycledItems === undefined || (Array.isArray(value.recycledItems) && value.recycledItems.every(item =>
      isRecord(item) && typeof item.instanceId === "string" && typeof item.definitionId === "string" &&
      ["common", "uncommon", "rare", "epic", "legendary"].includes(String(item.rarity)) &&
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
function isPreviousGameSaveState(value: unknown): value is PreviousGameSaveState {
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
function isSkillGameSaveState(value: unknown): value is SkillGameSaveState {
  if (!isPreviousGameSaveState(value)) return false;
  return isSkillCombatState((value as unknown as Record<string, unknown>).skillCombat);
}
function isWorldGameSaveState(value: unknown): value is WorldGameSaveState {
  if (!isSkillGameSaveState(value)) return false;
  return isWorldState((value as unknown as Record<string, unknown>).world, zoneCatalog, enemyCatalog);
}
function isGameSaveState(value: unknown): value is GameSaveState {
  if (!isWorldGameSaveState(value)) return false;
  const pending = (value as unknown as Record<string, unknown>).pendingOfflineMs;
  return typeof pending === "number" && Number.isFinite(pending) && pending >= 0;
}
interface PortableSaveEnvelope {
  format: "nebula-rpg-save";
  schemaVersion: number;
  savedAt: number;
  state: unknown;
}
function isPortableSaveEnvelope(value: unknown): value is PortableSaveEnvelope {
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
function migrateLegacyCombat(combat: LegacyCombatState): CombatState {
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

type SaveStatus = "loading" | "saved" | "saving" | "unavailable" | "error";
type Screen = "combat" | "inventory" | "loot" | "skills" | "world" | "settings";
const OFFLINE_BATCH_MS = 60 * 60 * 1000;

export default function App() {
  const arenaHost = useRef<HTMLDivElement>(null);
  const arenaGame = useRef<ReturnType<typeof createArena> | null>(null);
  const repository = useRef<SaveRepository<unknown> | null>(null);
  const [worldState, setWorldState] = useState<WorldState>(() => createWorldState(zoneCatalog));
  const initialEnemy = getCurrentEnemy(worldState, zoneCatalog, enemyCatalog);
  const latestWorldState = useRef<WorldState>(worldState);
  const latestEnemy = useRef(initialEnemy);
  const latestCombat = useRef<CombatState>(createCombatState({ health: initialEnemy.health, damage: initialEnemy.damage }));
  const latestCharacter = useRef<CharacterState>(createCharacterState());
  const latestInventory = useRef<EquipmentState>(createStarterEquipmentState());
  const latestLoot = useRef<LootState>(createLootState());
  const latestSkillCombat = useRef<SkillCombatState>(createSkillCombatState(initialEnemy.attacksPerSecond));
  const latestCombatModifiers = useRef<CombatSpecializationModifiers>(DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS);
  const latestOfflineRemaining = useRef(0);
  const defeatRestartTimeout = useRef<number | null>(null);
  const latestSkillLoadout = useRef<{ skillId: string; priority: number; enabled: boolean }[]>([]);
  const [combat, setCombat] = useState<CombatState>(() => applyEquipmentStatsToCombat(createCombatState({ health: initialEnemy.health, damage: initialEnemy.damage }), createStarterEquipmentState(), ["arcanist"]));
  const [character, setCharacter] = useState<CharacterState>(() => createCharacterState());
  const [inventory, setInventory] = useState<EquipmentState>(() => createStarterEquipmentState());
  const [loot, setLoot] = useState<LootState>(() => createLootState());
  const [selectedRecycleIds, setSelectedRecycleIds] = useState<string[]>([]);
  const [skillCombat, setSkillCombat] = useState<SkillCombatState>(() => createSkillCombatState(initialEnemy.attacksPerSecond));
  const [offlineRemainingMs, setOfflineRemainingMs] = useState(0);
  const [offlineReport, setOfflineReport] = useState<OfflineProgressReport | null>(null);
  const [screen, setScreen] = useState<Screen>("combat");
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const saveImportInput = useRef<HTMLInputElement>(null);
  const [saveTransferMessage, setSaveTransferMessage] = useState("");
  const [isLoaded, setIsLoaded] = useState(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("loading");

  const activeEnemy = getCurrentEnemy(worldState, zoneCatalog, enemyCatalog);
  const activeBossPhase = activeEnemy.bossPhases?.find(phase => phase.id === skillCombat.bossPhaseId);
  const activeZone = zoneCatalog.find(zone => zone.id === worldState.activeZoneId)!;
  latestWorldState.current = worldState;
  latestEnemy.current = activeEnemy;
  const activeBuild = character.builds[character.activeBuildId];
  const activeClassIds = activeBuild?.classIds ?? ["arcanist"];
  const maxActiveClassSlots = getMaxActiveClasses(character.level);
  const primaryClassId: ClassId = activeClassIds[0] ?? "arcanist";
  const activeClassDefinition = classCatalog.find(item => item.id === primaryClassId);
  const activeClassProgress = character.classProgress[primaryClassId];
  const activeSpecialization = activeClassDefinition?.specializations.find(
    item => item.id === activeClassProgress?.activeSpecializationId
  );
  const activeSpecializationName = activeSpecialization?.name ?? "Sans spécialisation";
  const activeClassSkills = getSkillsForBuild(character, character.activeBuildId);
  const passiveIdsForDisplay = activeBuild?.passiveIds ?? [];
  const passivePointsAvailable = getAvailablePassivePoints(character, character.activeBuildId, classPassiveCatalog);
  const passiveModifiers = getBuildPassiveModifiers(character, character.activeBuildId, classPassiveCatalog);
  const classModifierResult = getBuildClassModifiers(character, character.activeBuildId, classCatalog);
  latestCombatModifiers.current = combineCombatModifiers(
    classModifierResult.modifiers,
    passiveModifiers
  );
  const defaultSkillIds = activeClassIds
    .map(classId => activeClassSkills.find(skill => skill.classId === classId)?.id)
    .filter((id): id is string => id !== undefined);
  for (const skill of activeClassSkills) {
    if (defaultSkillIds.length >= 6) break;
    if (!defaultSkillIds.includes(skill.id)) defaultSkillIds.push(skill.id);
  }
  const defaultSkillSlots = [...defaultSkillIds, ...Array(Math.max(0, 6 - defaultSkillIds.length)).fill(null)].slice(0, 6);
  const skillSlotsForDisplay = activeBuild?.skillLoadoutConfigured
    ? activeBuild.skillSlots
    : defaultSkillSlots;
  const selectedSkillIds = skillSlotsForDisplay;
  latestSkillLoadout.current = selectedSkillIds
    .map((skillId, priority) => skillId ? { skillId, priority, enabled: true } : null)
    .filter((entry): entry is { skillId: string; priority: number; enabled: boolean } => entry !== null);
  const equipmentBonuses = getEquipmentBonuses(inventory, equipmentCatalog, activeClassIds);
  const equipmentSummonBonuses = getEquipmentSummonModifiers(inventory, equipmentCatalog, activeClassIds);
  const summonBonuses = combineSummonScalingModifiers(
    getBuildSummonModifiers(character, character.activeBuildId, classPassiveCatalog),
    equipmentSummonBonuses
  );


  function onToggleClass(classId: ClassId) {
    const definition = classCatalog.find(item => item.id === classId);
    if (!definition?.playable || !character.unlockedClassIds.includes(classId)) return;
    const nextClassIds = activeClassIds.includes(classId)
      ? activeClassIds.filter(id => id !== classId)
      : [...activeClassIds, classId];
    if (nextClassIds.length === 0) return;
    const nextCharacter = setBuildClasses(character, character.activeBuildId, nextClassIds, maxActiveClassSlots);
    latestCharacter.current = nextCharacter;
    setCharacter(nextCharacter);
  }

  function onSelectSpecialization(classId: ClassId, specializationId: string) {
    const nextCharacter = selectSpecialization(character, classId, specializationId, classCatalog);
    latestCharacter.current = nextCharacter;
    setCharacter(nextCharacter);
  }

  function onSkillSlotChange(slotIndex: number, skillId: string | null) {
    const nextSlots = [...skillSlotsForDisplay];
    nextSlots[slotIndex] = skillId;
    const nextCharacter = setBuildSkillSlots(character, character.activeBuildId, nextSlots, classSkillCatalog);
    latestCharacter.current = nextCharacter;
    setCharacter(nextCharacter);
  }

  function onPassiveToggle(passiveId: string, selected: boolean) {
    const nextPassiveIds = selected
      ? [...passiveIdsForDisplay, passiveId]
      : passiveIdsForDisplay.filter(id => id !== passiveId);
    const nextCharacter = setBuildPassives(character, character.activeBuildId, nextPassiveIds, classPassiveCatalog);
    latestCharacter.current = nextCharacter;
    setCharacter(nextCharacter);
  }

  function startEncounter(nextWorld: WorldState, navigateToCombat = true) {
    if (defeatRestartTimeout.current !== null) {
      window.clearTimeout(defeatRestartTimeout.current);
      defeatRestartTimeout.current = null;
    }
    const nextEnemy = getCurrentEnemy(nextWorld, zoneCatalog, enemyCatalog);
    latestWorldState.current = nextWorld;
    latestEnemy.current = nextEnemy;
    setWorldState(nextWorld);
    const nextCombat = applyEquipmentStatsToCombat(
      createCombatState({ health: nextEnemy.health, damage: nextEnemy.damage }),
      latestInventory.current,
      latestCharacter.current.builds[latestCharacter.current.activeBuildId]?.classIds ?? ["arcanist"]
    );
    latestCombat.current = nextCombat;
    latestSkillCombat.current = createSkillCombatState(nextEnemy.attacksPerSecond, latestCharacter.current.unlockedClassIds);
    setCombat(nextCombat);
    setSkillCombat(latestSkillCombat.current);
    if (navigateToCombat) setScreen("combat");
  }

  function onSelectZone(zoneId: string) {
    startEncounter(selectZone(worldState, zoneId, character.level, zoneCatalog));
  }

  function updateEquipment(nextInventory: EquipmentState) {
    const currentBuild = latestCharacter.current.builds[latestCharacter.current.activeBuildId];
    const currentClassIds = currentBuild?.classIds ?? ["arcanist"];
    const nextCombat = applyEquipmentStatsToCombat(latestCombat.current, nextInventory, currentClassIds);
    latestInventory.current = nextInventory;
    latestCombat.current = nextCombat;
    setInventory(nextInventory);
    setCombat(nextCombat);
  }

  function onEquip(instanceId: string) {
    const currentBuild = latestCharacter.current.builds[latestCharacter.current.activeBuildId];
    const currentClassIds = currentBuild?.classIds ?? ["arcanist"];
    updateEquipment(equipItem(latestInventory.current, instanceId, currentClassIds, equipmentCatalog));
  }

  function onUnequip(slot: EquipmentSlot) {
    updateEquipment(unequipItem(latestInventory.current, slot));
  }

  function onRecycleItems(instanceIds: readonly string[]) {
    if (instanceIds.length === 0) return;
    const selected = instanceIds.map(instanceId => {
      const owned = latestInventory.current.items.find(item => item.instanceId === instanceId);
      const definition = owned && equipmentCatalog.find(item => item.id === owned.definitionId);
      return owned && definition && !Object.values(latestInventory.current.equippedBySlot).includes(instanceId)
        ? { owned, definition } : null;
    });
    if (selected.some(item => item === null)) return;
    const total = selected.reduce((sum, item) => addBigValues(sum, getRecycleValue(item!.definition.rarity)), bigValue(0));
    const names = selected.map(item => item!.definition.name);
    if (!window.confirm("Recycler " + names.length + " objet(s) (" + names.join(", ") + ") contre " + formatBigValue(total) + " crédits ? Cette action est irréversible.")) return;
    const reward = recycleOwnedItems(latestLoot.current, latestInventory.current, instanceIds, equipmentCatalog);
    latestLoot.current = reward.state;
    latestInventory.current = reward.inventory;
    setLoot(reward.state);
    updateEquipment(reward.inventory);
    setSelectedRecycleIds([]);
  }

  function onToggleDismantleRarity(rarity: ItemRarity, enabled: boolean) {
    const current = latestLoot.current.dismantleRarities ?? ["common", "uncommon", "rare", "epic", "legendary"];
    const nextLoot = { ...latestLoot.current, dismantleRarities: enabled ? [...new Set([...current, rarity])] : current.filter(value => value !== rarity) };
    latestLoot.current = nextLoot;
    setLoot(nextLoot);
  }

  function onToggleAutoRecycle(setting: "autoRecycleEnabled" | "autoRecycleCommon" | "autoRecycleUncommon" | "autoDismantleInferiorEnabled", enabled: boolean) {
    const nextLoot = { ...latestLoot.current, [setting]: enabled };
    latestLoot.current = nextLoot;
    setLoot(nextLoot);
  }

  useEffect(() => {
    if (screen !== "combat" || !arenaHost.current) return;
    const game = createArena(arenaHost.current);
    arenaGame.current = game;
    return () => {
      arenaGame.current = null;
      game.destroy(true);
    };
  }, [screen]);

  useEffect(() => {
    if (!arenaGame.current) return;
    updateArena(arenaGame.current, {
      heroClassId: primaryClassId,
      heroHealthRatio: bigValueRatioToNumber(combat.playerHp, combat.playerMaxHp),
      enemyHealthRatio: bigValueRatioToNumber(combat.enemyHp, combat.enemyMaxHp),
      enemyName: activeEnemy.name,
      enemyLevel: activeEnemy.level,
      attackCount: String(combat.attackCount),
      summons: (skillCombat.summons ?? []).map(group => ({
        instanceId: group.instanceId,
        classId: group.classId,
        count: group.count,
        healthRatio: bigValueRatioToNumber(group.currentHealth ?? group.statsPerUnit.health, group.statsPerUnit.health),
        aggroPriority: group.aggroPriority ?? 0
      }))
    });
  }, [combat, skillCombat, activeEnemy, primaryClassId]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const saveRepository = createIndexedDbSaveRepository<unknown>();
    repository.current = saveRepository;

    void saveRepository.load().then(envelope => {
      if (cancelled) return;
      if (envelope?.schemaVersion === 1 && isLegacyGameSaveState(envelope.state)) {
        const restoredCharacter = unlockAvailableSpecializations(unlockAvailableClasses({
          ...envelope.state.character,
          level: levelForExperience(envelope.state.character.experience)
        }));
        const starterInventory = createStarterEquipmentState();
        const restoredCombat = applyEquipmentStatsToCombat(migrateLegacyCombat(envelope.state.combat), starterInventory, restoredCharacter.builds[restoredCharacter.activeBuildId]?.classIds ?? ["arcanist"]);
        setCombat(restoredCombat);
        setCharacter(restoredCharacter);
        setInventory(starterInventory);
        latestCombat.current = restoredCombat;
        latestCharacter.current = restoredCharacter;
        latestInventory.current = starterInventory;
        latestLoot.current = createLootState();
        setLoot(latestLoot.current);
        latestSkillCombat.current = createSkillCombatState(0.625, restoredCharacter.unlockedClassIds);
        setSkillCombat(latestSkillCombat.current);
      } else if (envelope?.schemaVersion === 2 && isEquipmentGameSaveState(envelope.state)) {
        const restoredCharacter = unlockAvailableSpecializations(unlockAvailableClasses({
          ...envelope.state.character,
          level: levelForExperience(envelope.state.character.experience)
        }));
        const restoredCombat = applyEquipmentStatsToCombat(migrateLegacyCombat(envelope.state.combat), envelope.state.inventory, restoredCharacter.builds[restoredCharacter.activeBuildId]?.classIds ?? ["arcanist"]);
        setCombat(restoredCombat);
        setCharacter(restoredCharacter);
        setInventory(envelope.state.inventory);
        latestCombat.current = restoredCombat;
        latestCharacter.current = restoredCharacter;
        latestInventory.current = envelope.state.inventory;
        latestLoot.current = createLootState();
        setLoot(latestLoot.current);
        latestSkillCombat.current = createSkillCombatState(0.625, restoredCharacter.unlockedClassIds);
        setSkillCombat(latestSkillCombat.current);
      } else if (envelope?.schemaVersion === 3 && isLootGameSaveState(envelope.state)) {
        const restoredCharacter = unlockAvailableSpecializations(unlockAvailableClasses({
          ...envelope.state.character,
          level: levelForExperience(envelope.state.character.experience)
        }));
        const restoredCombat = applyEquipmentStatsToCombat(migrateLegacyCombat(envelope.state.combat), envelope.state.inventory, restoredCharacter.builds[restoredCharacter.activeBuildId]?.classIds ?? ["arcanist"]);
        setCombat(restoredCombat);
        setCharacter(restoredCharacter);
        setInventory(envelope.state.inventory);
        setLoot(envelope.state.loot);
        latestCombat.current = restoredCombat;
        latestCharacter.current = restoredCharacter;
        latestInventory.current = envelope.state.inventory;
        latestLoot.current = envelope.state.loot;
        latestSkillCombat.current = createSkillCombatState(0.625, restoredCharacter.unlockedClassIds);
        setSkillCombat(latestSkillCombat.current);
      } else if (envelope?.schemaVersion === 4 && isPreviousGameSaveState(envelope.state)) {
        const restoredCharacter = unlockAvailableSpecializations(unlockAvailableClasses({
          ...envelope.state.character,
          level: levelForExperience(envelope.state.character.experience)
        }));
        const restoredCombat = applyEquipmentStatsToCombat(envelope.state.combat, envelope.state.inventory, restoredCharacter.builds[restoredCharacter.activeBuildId]?.classIds ?? ["arcanist"]);
        setCombat(restoredCombat);
        setCharacter(restoredCharacter);
        setInventory(envelope.state.inventory);
        setLoot(envelope.state.loot);
        latestCombat.current = restoredCombat;
        latestCharacter.current = restoredCharacter;
        latestInventory.current = envelope.state.inventory;
        latestLoot.current = envelope.state.loot;
        latestSkillCombat.current = createSkillCombatState(0.625, restoredCharacter.unlockedClassIds);
        setSkillCombat(latestSkillCombat.current);
      } else if (envelope?.schemaVersion === 5 && isSkillGameSaveState(envelope.state)) {
        const restoredCharacter = unlockAvailableSpecializations(unlockAvailableClasses({
          ...envelope.state.character,
          level: levelForExperience(envelope.state.character.experience)
        }));
        const restoredCombat = applyEquipmentStatsToCombat(envelope.state.combat, envelope.state.inventory, restoredCharacter.builds[restoredCharacter.activeBuildId]?.classIds ?? ["arcanist"]);
        setCombat(restoredCombat);
        setCharacter(restoredCharacter);
        setInventory(envelope.state.inventory);
        setLoot(envelope.state.loot);
        setSkillCombat(envelope.state.skillCombat);
        latestCombat.current = restoredCombat;
        latestCharacter.current = restoredCharacter;
        latestInventory.current = envelope.state.inventory;
        latestLoot.current = envelope.state.loot;
        latestSkillCombat.current = envelope.state.skillCombat;
      } else if (envelope?.schemaVersion === 6 && isWorldGameSaveState(envelope.state)) {
        const restoredCharacter = unlockAvailableSpecializations(unlockAvailableClasses({
          ...envelope.state.character,
          level: levelForExperience(envelope.state.character.experience)
        }));
        const restoredCombat = applyEquipmentStatsToCombat(envelope.state.combat, envelope.state.inventory, restoredCharacter.builds[restoredCharacter.activeBuildId]?.classIds ?? ["arcanist"]);
        setCombat(restoredCombat);
        setCharacter(restoredCharacter);
        setInventory(envelope.state.inventory);
        setLoot(envelope.state.loot);
        setSkillCombat(envelope.state.skillCombat);
        latestCombat.current = restoredCombat;
        latestCharacter.current = restoredCharacter;
        latestInventory.current = envelope.state.inventory;
        latestLoot.current = envelope.state.loot;
        latestSkillCombat.current = envelope.state.skillCombat;
      } else if ((envelope?.schemaVersion === 7 || envelope?.schemaVersion === 8 || envelope?.schemaVersion === 9 || envelope?.schemaVersion === 10) && isGameSaveState(envelope.state)) {
        const restoredCharacter = unlockAvailableSpecializations(unlockAvailableClasses({
          ...envelope.state.character,
          level: levelForExperience(envelope.state.character.experience)
        }));
        const restoredCombat = applyEquipmentStatsToCombat(envelope.state.combat, envelope.state.inventory, restoredCharacter.builds[restoredCharacter.activeBuildId]?.classIds ?? ["arcanist"]);
        setCombat(restoredCombat);
        setCharacter(restoredCharacter);
        setInventory(envelope.state.inventory);
        setLoot(envelope.state.loot);
        const restoredSkillCombat = ensureSkillCombatResources(envelope.state.skillCombat, restoredCharacter.unlockedClassIds);
        setSkillCombat(restoredSkillCombat);
        latestCombat.current = restoredCombat;
        latestCharacter.current = restoredCharacter;
        latestInventory.current = envelope.state.inventory;
        latestLoot.current = envelope.state.loot;
        latestSkillCombat.current = restoredSkillCombat;
      }
      const specializationProgress = unlockAvailableSpecializations(latestCharacter.current);
      latestCharacter.current = specializationProgress;
      setCharacter(specializationProgress);
      const restoredWorld = (envelope?.schemaVersion === 6 && isWorldGameSaveState(envelope.state)) ||
        ((envelope?.schemaVersion === 7 || envelope?.schemaVersion === 8 || envelope?.schemaVersion === 9 || envelope?.schemaVersion === 10) && isGameSaveState(envelope.state))
        ? envelope.state.world
        : createWorldState(zoneCatalog);
      const unlockedWorld = unlockAvailableZones(restoredWorld, latestCharacter.current.level, zoneCatalog);
      latestWorldState.current = unlockedWorld;
      latestEnemy.current = getCurrentEnemy(unlockedWorld, zoneCatalog, enemyCatalog);
      setWorldState(unlockedWorld);
      const storedPendingOfflineMs = (envelope?.schemaVersion === 7 || envelope?.schemaVersion === 8 || envelope?.schemaVersion === 9 || envelope?.schemaVersion === 10) && isGameSaveState(envelope.state)
        ? envelope.state.pendingOfflineMs
        : 0;
      const elapsedSinceSaveMs = envelope ? Math.max(0, Date.now() - envelope.savedAt) : 0;
      const offlineElapsedMs = storedPendingOfflineMs + elapsedSinceSaveMs;
      latestOfflineRemaining.current = offlineElapsedMs;
      setOfflineRemainingMs(offlineElapsedMs);
      setSaveStatus("saved");
      setIsLoaded(true);
    }).catch(() => {
      if (cancelled) return;
      setSaveStatus("unavailable");
      setIsLoaded(true);
    });

    return () => { cancelled = true; };
  }, []);

  useEffect(() => { latestCombat.current = combat; }, [combat]);
  useEffect(() => { latestCharacter.current = character; }, [character]);
  useEffect(() => { latestInventory.current = inventory; }, [inventory]);
  useEffect(() => { latestLoot.current = loot; }, [loot]);
  useEffect(() => { latestSkillCombat.current = skillCombat; }, [skillCombat]);
  useEffect(() => { latestWorldState.current = worldState; }, [worldState]);
  useEffect(() => { latestOfflineRemaining.current = offlineRemainingMs; }, [offlineRemainingMs]);

  useEffect(() => {
    if (!isLoaded) return;
    let saving = false;
    const saveLatest = async () => {
      if (saving || !repository.current) return;
      saving = true;
      setSaveStatus("saving");
      try {
        await repository.current.save({
          combat: latestCombat.current,
          character: latestCharacter.current,
          inventory: latestInventory.current,
          loot: latestLoot.current,
          skillCombat: latestSkillCombat.current,
          world: latestWorldState.current,
          pendingOfflineMs: latestOfflineRemaining.current
        }, 10);
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      } finally {
        saving = false;
      }
    };
    const interval = window.setInterval(() => { void saveLatest(); }, 5000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") void saveLatest();
    };
    const onPageHide = () => { void saveLatest(); };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;
    let previous = performance.now();
    let accumulator = 0;
    let frame = 0;
    let active = true;
    const tick = (now: number) => {
      if (!active) return;
      accumulator += Math.min(now - previous, 250);
      previous = now;
      if (accumulator >= 50) {
        const elapsed = Math.floor(accumulator / 50) * 50;
        accumulator %= 50;
        if (latestOfflineRemaining.current > 0) {
          const batchMs = Math.min(latestOfflineRemaining.current, OFFLINE_BATCH_MS);
          try {
            const offline = simulateOfflineProgress({
              elapsedMs: batchMs,
              combat: latestCombat.current,
              skillCombat: latestSkillCombat.current,
              character: latestCharacter.current,
              inventory: latestInventory.current,
              loot: latestLoot.current,
              world: latestWorldState.current,
              loadout: latestSkillLoadout.current,
              combatModifiers: latestCombatModifiers.current,
              skills: getSkillsForBuild(latestCharacter.current, latestCharacter.current.activeBuildId),
              procDefinitions: getBuildProcDefinitions(latestCharacter.current, latestCharacter.current.activeBuildId, classPassiveCatalog),
              summonScaling: combineSummonScalingModifiers(getBuildSummonModifiers(latestCharacter.current, latestCharacter.current.activeBuildId, classPassiveCatalog), getEquipmentSummonModifiers(latestInventory.current, equipmentCatalog, latestCharacter.current.builds[latestCharacter.current.activeBuildId]?.classIds ?? []))
            });
            latestCombat.current = offline.combat;
            latestSkillCombat.current = offline.skillCombat;
            latestCharacter.current = offline.character;
            latestInventory.current = offline.inventory;
            latestLoot.current = offline.loot;
            latestWorldState.current = offline.world;
            latestEnemy.current = getCurrentEnemy(offline.world, zoneCatalog, enemyCatalog);
            setCombat(offline.combat);
            setSkillCombat(offline.skillCombat);
            setCharacter(offline.character);
            setInventory(offline.inventory);
            setLoot(offline.loot);
            setWorldState(offline.world);
            setOfflineReport(previous => ({
              elapsedMsConsumed: (previous?.elapsedMsConsumed ?? 0) + offline.report.elapsedMsConsumed,
              encountersDefeated: (previous?.encountersDefeated ?? 0) + offline.report.encountersDefeated,
              experienceAwarded: addBigValues(previous?.experienceAwarded ?? bigValue(0), offline.report.experienceAwarded),
              creditsAwarded: addBigValues(previous?.creditsAwarded ?? bigValue(0), offline.report.creditsAwarded),
              itemsAwarded: (previous?.itemsAwarded ?? 0) + offline.report.itemsAwarded,
              haltedByDefeat: (previous?.haltedByDefeat ?? false) || offline.report.haltedByDefeat
            }));
            const remaining = offline.report.haltedByDefeat
              ? 0
              : Math.max(0, latestOfflineRemaining.current - offline.report.elapsedMsConsumed);
            latestOfflineRemaining.current = remaining;
            setOfflineRemainingMs(remaining);
          } catch {
            latestOfflineRemaining.current = 0;
            setOfflineRemainingMs(0);
            setSaveStatus("error");
          }
        } else if (latestCombat.current.defeated) {
          // A victory is already rewarded; start the next encounter without waiting for input.
          const nextWorld = advanceWorldEncounter(latestWorldState.current, zoneCatalog);
          const nextEnemy = getCurrentEnemy(nextWorld, zoneCatalog, enemyCatalog);
          latestWorldState.current = nextWorld;
          latestEnemy.current = nextEnemy;
          setWorldState(nextWorld);
          const activeBuild = latestCharacter.current.builds[latestCharacter.current.activeBuildId];
          const nextCombat = applyEquipmentStatsToCombat(
            createCombatState({ health: nextEnemy.health, damage: nextEnemy.damage }),
            latestInventory.current,
            activeBuild?.classIds ?? ["arcanist"]
          );
          latestCombat.current = nextCombat;
          latestSkillCombat.current = createSkillCombatState(nextEnemy.attacksPerSecond, latestCharacter.current.unlockedClassIds);
          setCombat(nextCombat);
          setSkillCombat(latestSkillCombat.current);
        } else if (!latestSkillCombat.current.playerDefeated) {
          const wasPlayerDefeated = latestSkillCombat.current.playerDefeated;
          const result = advanceCombatWithSkills(
            latestCombat.current,
            latestSkillCombat.current,
            elapsed,
            latestSkillLoadout.current,
            getSkillsForBuild(latestCharacter.current, latestCharacter.current.activeBuildId),
            latestCombatModifiers.current,
            getBuildProcDefinitions(latestCharacter.current, latestCharacter.current.activeBuildId, classPassiveCatalog),
            latestEnemy.current.bossPhases ?? [],
            combineSummonScalingModifiers(
              getBuildSummonModifiers(latestCharacter.current, latestCharacter.current.activeBuildId, classPassiveCatalog),
              getEquipmentSummonModifiers(
                latestInventory.current,
                equipmentCatalog,
                latestCharacter.current.builds[latestCharacter.current.activeBuildId]?.classIds ?? []
              )
            )
          );
          latestCombat.current = result.combat;
          latestSkillCombat.current = result.skills;
          setCombat(result.combat);
          setSkillCombat(result.skills);
          if (!wasPlayerDefeated && result.skills.playerDefeated && defeatRestartTimeout.current === null) {
            // Show the defeat state briefly, then retry with a different enemy of the same rarity.
            defeatRestartTimeout.current = window.setTimeout(() => {
              defeatRestartTimeout.current = null;
              const retryWorld = selectRandomEnemyInSameTier(latestWorldState.current, zoneCatalog, enemyCatalog);
              startEncounter(retryWorld, false);
            }, 1500);
          }
          const defeatedEvents = result.events.filter(event => event.type === "enemy-defeated");
          if (defeatedEvents.length > 0) {
            const defeatedEnemy = latestEnemy.current;
            const rewardedCharacter = unlockAvailableSpecializations(
              grantCombatExperienceRewards(latestCharacter.current, defeatedEvents, defeatedEnemy.experienceReward)
            );
            latestCharacter.current = rewardedCharacter;
            setCharacter(rewardedCharacter);
            for (const event of defeatedEvents) {
              const lootTable = lootTableCatalog.find(table => table.id === defeatedEnemy.lootTableId);
              if (!lootTable) throw new Error("No loot table is registered for enemy: " + defeatedEnemy.id);
              const reward = rollLoot(
                latestLoot.current,
                latestInventory.current,
                lootTable,
                defeatedEnemy.id,
                (Number(BigInt(event.id) % 0xFFFFFFFFn) + latestLoot.current.nextDropSequence) >>> 0,
                equipmentCatalog,
                affixCatalog,
                latestCharacter.current.builds[latestCharacter.current.activeBuildId]?.classIds ?? ["arcanist"]
              );
              latestLoot.current = reward.state;
              latestInventory.current = reward.inventory;
            }
            setLoot(latestLoot.current);
            setInventory(latestInventory.current);
            const unlockedWorld = unlockAvailableZones(latestWorldState.current, rewardedCharacter.level, zoneCatalog);
            if (unlockedWorld.unlockedZoneIds.length !== latestWorldState.current.unlockedZoneIds.length) {
              latestWorldState.current = unlockedWorld;
              setWorldState(unlockedWorld);
            }
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      if (defeatRestartTimeout.current !== null) {
        window.clearTimeout(defeatRestartTimeout.current);
        defeatRestartTimeout.current = null;
      }
    };
  }, [isLoaded]);

  const hpPercent = Math.max(0, Math.min(100, bigValueRatioToNumber(combat.enemyHp, combat.enemyMaxHp) * 100));
  const playerPercent = Math.max(0, Math.min(100, bigValueRatioToNumber(combat.playerHp, combat.playerMaxHp) * 100));
  const experienceProgress = getExperienceProgress(character.experience);
  const earnedThisLevel = subtractBigValues(character.experience, experienceProgress.currentLevelExperience);
  const requiredThisLevel = subtractBigValues(experienceProgress.nextLevelExperience, experienceProgress.currentLevelExperience);
  const renderEquipmentSlot = (slot: EquipmentSlot) => {
    const instanceId = inventory.equippedBySlot[slot];
    const owned = inventory.items.find(item => item.instanceId === instanceId);
    const definition = owned ? equipmentCatalog.find(item => item.id === owned.definitionId) : undefined;
    const compatible = !definition?.classRestrictions?.length || definition.classRestrictions.some(classId => activeClassIds.includes(classId));
    return (
      <div className={`equipment-slot hero-slot ${slot} ${instanceId && !compatible ? "inactive" : ""}`} key={slot}>
        <span className="slot-name">{SLOT_LABELS[slot]}</span>
        <span className={`item-name ${definition?.rarity ?? "empty"}`}>{definition?.name ?? "Emplacement vide"}</span>
        {instanceId && <span className="slot-status">{compatible ? "ÉQUIPÉ" : "INACTIF"}</span>}
        {instanceId && <button className="small-action" onClick={() => onUnequip(slot)}>Retirer</button>}
      </div>
    );
  };

  const saveLabel: Record<SaveStatus, string> = {
    loading: "CHARGEMENT",
    saving: "SAUVEGARDE…",
    saved: "SAUVEGARDÉ",
    unavailable: "SAUVEGARDE INDISPONIBLE",
    error: "ERREUR DE SAUVEGARDE"
  };

  const exportSave = async () => {
    if (!isLoaded || !repository.current) return;
    try {
      const state: GameSaveState = {
        combat,
        character,
        inventory,
        loot,
        skillCombat,
        world: worldState,
        pendingOfflineMs: offlineRemainingMs
      };
      const envelope: PortableSaveEnvelope = { format: "nebula-rpg-save", schemaVersion: 10, savedAt: Date.now(), state };
      const filename = "nebula-save-" + new Date().toISOString().slice(0, 10) + ".json";
      const file = new File([JSON.stringify(envelope, null, 2)], filename, { type: "application/json" });
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Sauvegarde NÉBULA" });
      } else {
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setSaveTransferMessage("Sauvegarde exportée. Conservez le fichier dans un emplacement sûr.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSaveTransferMessage(error instanceof Error ? error.message : "Export impossible.");
    }
  };

  const importSaveFile = async (file?: File) => {
    if (!file || !repository.current) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Fichier trop volumineux pour une sauvegarde NÉBULA.");
      const parsed: unknown = JSON.parse(await file.text());
      if (!isPortableSaveEnvelope(parsed)) {
        throw new Error("Fichier invalide ou version de sauvegarde non prise en charge.");
      }
      if (!window.confirm("Remplacer la progression locale par cette sauvegarde ? La progression actuelle sera écrasée.")) return;
      await repository.current.save(parsed.state, parsed.schemaVersion);
      window.location.reload();
    } catch (error) {
      setSaveTransferMessage(error instanceof Error ? error.message : "Import impossible.");
    } finally {
      if (saveImportInput.current) saveImportInput.current.value = "";
    }
  };
  return (
    <main className="shell">
      <header className="topbar">
        <div className="topbar-brand">
          <span className="eyebrow">CHRONIQUES DE L’ASTRE</span>
          <h1>NÉBULA</h1>
          <div className="topbar-status">
            <span className={`save-state ${saveStatus}`}>{saveLabel[saveStatus]}</span>
            <span className={`connection-state ${isOnline ? "online" : "offline"}`} role="status">{isOnline ? "EN LIGNE" : "HORS LIGNE"}</span>
          </div>
        </div>
        <div className="topbar-actions">
          <div className="level"><span>NIVEAU</span><strong>{character.level}</strong></div>
          <button className="settings-button" aria-label="Paramètres et sauvegarde" onClick={() => setScreen("settings")}>⚙</button>
        </div>
      </header>
      <section className="hero-card">
        <div className="hero-copy"><span className="eyebrow">HÉROS · CLASSE ACTIVE</span><h2>Éclat astral</h2><p>{activeClassDefinition?.name ?? "Classe"} · {activeSpecializationName}</p></div>
        <div className="orb"><span>✦</span></div>
        <div className="resource-grid">{activeClassIds.map(classId => {
          const pool = skillCombat.classResources?.[classId];
          const current = pool?.current ?? (classId === primaryClassId ? skillCombat.resource : bigValue(0));
          const maximum = pool?.maximum ?? (classId === primaryClassId ? skillCombat.maxResource : bigValue(100));
          return <div className="resource" key={classId}><span>{classResourceCatalog.find(item => item.classId === classId)?.name ?? "RESSOURCE DE CLASSE"}</span><strong>{formatBigValue(current)} <small>/ {formatBigValue(maximum)}</small></strong><div className="meter"><i style={{ width: (bigValueRatioToNumber(current, maximum) * 100) + "%" }} /></div></div>;
        })}</div>
        <div className="xp-progress">
          <div className="xp-heading"><span>EXPÉRIENCE</span><strong>+{formatBigValue(activeEnemy.experienceReward)} XP / VICTOIRE</strong></div>
          <div className="meter xp-meter"><i style={{ width: (experienceProgress.progress * 100) + "%" }} /></div>
          <div className="xp-values"><span>{formatBigValue(earnedThisLevel)} XP</span><span>{formatBigValue(requiredThisLevel)} XP</span></div>
        </div>
        {offlineRemainingMs > 0 && <div className="offline-banner">PROGRESSION HORS LIGNE · {Math.ceil(offlineRemainingMs / 60000)} MIN RESTANTES</div>}
        {offlineRemainingMs === 0 && offlineReport && offlineReport.encountersDefeated > 0 && <div className="offline-report">
          <strong>Depuis votre dernière session</strong>
          <span>{offlineReport.encountersDefeated} combats · +{formatBigValue(offlineReport.experienceAwarded)} XP · +{formatBigValue(offlineReport.creditsAwarded)} crédits · {offlineReport.itemsAwarded} objets</span>
          {offlineReport.haltedByDefeat && <small>La progression s'est arrêtée après la défaite du héros.</small>}
        </div>}
      </section>
      {screen === "combat" ? (
        <section className="combat-card">
          <div className="section-heading"><div><span className="eyebrow">ZONE · NIVEAU REQUIS {activeZone.requiredLevel}</span><h2>{activeZone.name}</h2></div><span className="live"><i /> AUTO</span></div>
          <div className="arena" ref={arenaHost} />
          <div className="enemy-row"><div><span className="eyebrow">ENNEMI · {(ENEMY_RARITY_LABELS[activeEnemy.rarity] ?? "ENNEMI")} · NIVEAU {activeEnemy.level}</span><strong>{combat.defeated ? activeEnemy.name + " vaincu" : skillCombat.playerDefeated ? "Héros vaincu" : activeEnemy.name}</strong>{activeBossPhase && <small className="boss-phase">{activeBossPhase.name}</small>}</div><strong className="hp-number">{formatBigValue(combat.enemyHp)} <small>/ {formatBigValue(combat.enemyMaxHp)}</small></strong></div>
          <div className="meter enemy"><i style={{ width: hpPercent + "%" }} /></div>
          <div className="player-row"><span>PV du héros</span><strong>{formatBigValue(combat.playerHp)} / {formatBigValue(combat.playerMaxHp)}</strong></div>
          <div className="meter player"><i style={{ width: playerPercent + "%" }} /></div>
          <div className="combat-stats"><span><small>DÉGÂTS</small><strong>{formatBigValue(combat.playerDamage)}</strong></span><span><small>VITESSE</small><strong>{formatDecimal(combat.attacksPerSecond)} APS</strong></span><span><small>FRAPPES</small><strong>{combat.attackCount}</strong></span></div>
          {(skillCombat.summons ?? []).length > 0 && <div className="combat-stats summon-stats"><span><small>INVOCATIONS</small><strong>{pluralize((skillCombat.summons ?? []).length, "groupe", "groupes")}</strong></span>{(skillCombat.summons ?? []).map(group => <span key={group.instanceId}><small>{summonCatalog.find(item => item.id === group.definitionId)?.name ?? "Invocation inconnue"} × {group.count}</small><strong>{formatBigValue(group.aggregateDamagePerAttack)} DÉGÂTS · {formatDecimal(group.statsPerUnit.attacksPerSecond)} APS</strong><small>{group.aggroPriority > 0 ? "GARDE · " : ""}{formatBigValue(group.currentHealth)} / {formatBigValue(group.statsPerUnit.health)} PV · {formatBigValue(group.statsPerUnit.defense)} DÉF / unité</small></span>)}</div>}
          {skillCombat.playerDefeated && <button className="next" onClick={() => startEncounter(worldState)}>Recommencer <span>↗</span></button>}
        </section>
      ) : screen === "inventory" ? (
        <section className="inventory-card">
          <div className="section-heading"><div><span className="eyebrow">ÉQUIPEMENT DU HÉROS</span><h2>Arsenal astral</h2></div><span className="inventory-count">{inventory.items.length} OBJETS</span></div>
          <div className="hero-equipment-layout">
            <div className="hero-slot-column">
              {(["weapon", "head", "hands", "ring"] as EquipmentSlot[]).map(renderEquipmentSlot)}
            </div>
            <div className="hero-avatar">
              <svg viewBox="0 0 220 300" role="img" aria-label="Silhouette astrale du héros">
                <defs>
                  <radialGradient id="hero-aura"><stop offset="0" stopColor="#9b78ed" stopOpacity=".55"/><stop offset="1" stopColor="#30234f" stopOpacity="0"/></radialGradient>
                  <linearGradient id="hero-robe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7b63bd"/><stop offset=".52" stopColor="#292541"/><stop offset="1" stopColor="#11182c"/></linearGradient>
                  <linearGradient id="hero-cyan" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8af2f0"/><stop offset="1" stopColor="#4385a8"/></linearGradient>
                </defs>
                <circle cx="110" cy="142" r="118" fill="url(#hero-aura)"/>
                <ellipse cx="110" cy="282" rx="56" ry="9" fill="#080b18" opacity=".8"/>
                <path d="M54 270 L69 179 L82 132 L138 132 L151 179 L166 270 L137 277 L124 212 L96 212 L83 277 Z" fill="url(#hero-robe)" stroke="#8f78ce" strokeWidth="2"/>
                <path d="M82 134 L110 119 L138 134 L151 176 L129 188 L110 169 L91 188 L69 176 Z" fill="#383253" stroke="url(#hero-cyan)" strokeWidth="2"/>
                <path d="M83 135 L60 151 L42 214 L57 221 L88 174 M137 135 L160 151 L178 214 L163 221 L132 174" fill="#292641" stroke="#7665ad" strokeWidth="5" strokeLinejoin="round"/>
                <path d="M88 57 Q110 24 132 57 L139 98 Q132 127 110 133 Q88 127 81 98 Z" fill="#b9a2c9" stroke="#d7c9ed" strokeWidth="2"/>
                <path d="M73 80 Q73 35 110 20 Q147 35 147 80 L135 72 L127 53 L110 44 L93 53 L85 72 Z" fill="#24213b" stroke="#8f78ce" strokeWidth="3"/>
                <path d="M73 79 L61 116 L86 106 L93 67 M147 79 L159 116 L134 106 L127 67" fill="#332b53" stroke="#9e8bd4" strokeWidth="2"/>
                <path d="M98 91 Q110 97 122 91" fill="none" stroke="#4b4268" strokeWidth="2"/>
                <path d="M110 143 L121 159 L110 177 L99 159 Z" fill="#9d7bea" stroke="#a9f3f0" strokeWidth="2"/>
                <path d="M110 177 L110 253" stroke="#6bd8df" strokeWidth="2" opacity=".8"/>
                <path d="M84 190 L70 257 M136 190 L150 257" stroke="#a08bd7" strokeWidth="2" opacity=".7"/>
                <path d="M80 270 L105 270 L100 284 L69 284 Z M115 270 L140 270 L151 284 L120 284 Z" fill="#171c30" stroke="#6a5a9e" strokeWidth="2"/>
                <path d="M41 204 L29 269" stroke="url(#hero-cyan)" strokeWidth="4" strokeLinecap="round"/>
                <path d="M29 269 L22 280 M29 269 L36 280" stroke="#9d7bea" strokeWidth="3" strokeLinecap="round"/>
                <circle cx="29" cy="196" r="8" fill="#70dfe4" stroke="#b8ffff" strokeWidth="2"/>
                <circle cx="171" cy="64" r="3" fill="#8de9e9"/><circle cx="49" cy="92" r="2" fill="#b69aff"/><circle cx="171" cy="174" r="2" fill="#b69aff"/>
              </svg>
              <span className="hero-avatar-caption">ÉCLAT ASTRAL</span>
            </div>
            <div className="hero-slot-column">
              {(["chest", "legs", "feet", "amulet"] as EquipmentSlot[]).map(renderEquipmentSlot)}
            </div>
          </div>
          <div className="inventory-stats">
            <span><small>ATTAQUE</small><strong>+{formatBigValue(equipmentBonuses.attackDamage)}</strong></span>
            <span><small>VIE</small><strong>+{formatBigValue(equipmentBonuses.maxHealth)}</strong></span>
            <span><small>VITESSE</small><strong>+{formatBigValue(equipmentBonuses.attackSpeed)}</strong></span>
          </div>
          <dl className="summon-bonus-list">
            <div><dt>Quantité d’invocations</dt><dd>×{summonBonuses.countMultiplier} · +{summonBonuses.additionalCount}</dd></div>
            <div><dt>Statistiques des invocations</dt><dd>PV ×{formatBigValue(summonBonuses.healthMultiplier)} · DÉG ×{formatBigValue(summonBonuses.damageMultiplier)} · DÉF ×{formatBigValue(summonBonuses.defenseMultiplier)} · APS ×{formatDecimal(summonBonuses.attackSpeedMultiplier)}</dd></div>
          </dl>
          <div className="inventory-list">
            <span className="eyebrow">OBJETS POSSÉDÉS</span>
            {inventory.items.map(item => {
              const definition = equipmentCatalog.find(entry => entry.id === item.definitionId);
              if (!definition) return null;
              const equipped = Object.values(inventory.equippedBySlot).includes(item.instanceId);
              const compatible = !definition.classRestrictions?.length || definition.classRestrictions.some(classId => activeClassIds.includes(classId));
              const currentSlotItemId = inventory.equippedBySlot[definition.slot];
              const comparisonInventory = { ...inventory, equippedBySlot: { ...inventory.equippedBySlot, [definition.slot]: item.instanceId } };
              const currentBonuses = getEquipmentBonuses(inventory, equipmentCatalog, activeClassIds);
              const proposedBonuses = getEquipmentBonuses(comparisonInventory, equipmentCatalog, activeClassIds);
              const comparisons = [
                { label: "ATQ", delta: subtractBigValues(proposedBonuses.attackDamage, currentBonuses.attackDamage) },
                { label: "PV", delta: subtractBigValues(proposedBonuses.maxHealth, currentBonuses.maxHealth) },
                { label: "VIT", delta: subtractBigValues(proposedBonuses.attackSpeed, currentBonuses.attackSpeed) }
              ].filter(entry => entry.delta.mantissa !== 0);
              return <div className="inventory-item equipment-item-row" key={item.instanceId}>
                <div className="equipment-item-copy">
                  <strong className={definition.rarity}>{definition.name}</strong>
                  <small>{SLOT_LABELS[definition.slot]} · {RARITY_LABELS[definition.rarity]}{item.affixes?.length ? " · " + item.affixes.map(affix => "+" + (affix.exactIntegerValue ?? formatBigValue(affix.value)) + " " + EQUIPMENT_STAT_LABELS[affix.stat]).join(" · ") : ""}</small>
                  {!equipped && compatible && <small className="equipment-comparison">
                    {currentSlotItemId ? "Remplace l'objet équipé · " : "Emplacement libre · "}
                    {comparisons.length ? comparisons.map(entry => entry.label + " " + (entry.delta.mantissa > 0 ? "+" : "") + formatBigValue(entry.delta)).join(" · ") : "Aucun changement sur les statistiques principales"}
                  </small>}
                </div>
                {equipped ? <span className="equipped-label">{compatible ? "ÉQUIPÉ" : "ÉQUIPÉ · INACTIF"}</span> : <button className="small-action" disabled={!compatible} onClick={() => onEquip(item.instanceId)}>{compatible ? "Équiper" : "Classe incompatible"}</button>}
              </div>;
            })}
          </div>
        </section>
      ) : screen === "loot" ? (
        <section className="inventory-card">
          <div className="section-heading"><div><span className="eyebrow">RÉCOMPENSES DE COMBAT</span><h2>Butin récupéré</h2></div><span className="inventory-count">{loot.drops.length} OBJETS</span></div>
          <div className="inventory-stats">
            <span><small>CRÉDITS</small><strong>{formatBigValue(loot.credits)}</strong></span>
            <span><small>OBJETS OBTENUS</small><strong>{loot.drops.length}</strong></span>
            <span><small>RECYCLÉS</small><strong>{loot.recycledItems?.length ?? 0}</strong></span>
          </div>
          <div className="recycle-panel">
            <div className="passive-heading"><div><span className="eyebrow">AUTOMATISATION</span><strong>Recyclage automatique</strong></div><span className={loot.autoRecycleEnabled ? "recycle-active" : ""}>{loot.autoRecycleEnabled ? "ACTIF" : "INACTIF"}</span></div>
            <label className="recycle-toggle"><input type="checkbox" checked={loot.autoRecycleEnabled ?? false} onChange={event => onToggleAutoRecycle("autoRecycleEnabled", event.target.checked)} /><span><strong>Activer le recyclage automatique</strong><small>Les objets éligibles sont convertis en crédits dès leur obtention.</small></span></label>
            <label className="recycle-toggle"><input type="checkbox" checked={loot.autoRecycleCommon ?? false} disabled={!loot.autoRecycleEnabled} onChange={event => onToggleAutoRecycle("autoRecycleCommon", event.target.checked)} /><span><strong>Objets communs · 5 crédits</strong><small>Recyclage automatique à l'obtention.</small></span></label>
            <label className="recycle-toggle"><input type="checkbox" checked={loot.autoRecycleUncommon ?? false} disabled={!loot.autoRecycleEnabled} onChange={event => onToggleAutoRecycle("autoRecycleUncommon", event.target.checked)} /><span><strong>Objets inhabituels · 12 crédits</strong><small>Recyclage automatique à l'obtention.</small></span></label>
            <div className="passive-heading dismantle-heading"><div><span className="eyebrow">DÉMANTÈLEMENT INTELLIGENT</span><strong>Équipements inférieurs</strong></div><span className={loot.autoDismantleInferiorEnabled ? "recycle-active" : ""}>{loot.autoDismantleInferiorEnabled ? "ACTIF" : "INACTIF"}</span></div>
            <label className="recycle-toggle"><input type="checkbox" checked={loot.autoDismantleInferiorEnabled ?? false} onChange={event => onToggleAutoRecycle("autoDismantleInferiorEnabled", event.target.checked)} /><span><strong>Démanteler automatiquement les objets inférieurs</strong><small>Compare chaque nouvel objet à celui équipé dans le même emplacement, affixes et bonus d'invocation compris.</small></span></label>
            <div className="dismantle-rarity-filters"><strong>Raretés autorisées</strong>{(["common", "uncommon", "rare", "epic", "legendary"] as ItemRarity[]).map(rarity => <label key={rarity}><input type="checkbox" checked={(loot.dismantleRarities ?? ["common", "uncommon", "rare", "epic", "legendary"]).includes(rarity)} onChange={event => onToggleDismantleRarity(rarity, event.target.checked)} /><span>{RARITY_LABELS[rarity]}</span></label>)}</div>
            <p className="recycle-protection">Toutes les raretés sont éligibles par défaut. Les objets équipés sont toujours protégés. Les comparaisons mixtes ou sans équipement de référence sont conservées.</p>
          </div>
          <div className="dismantle-preview">
            <div><span className="eyebrow">ANALYSE DE L'INVENTAIRE</span><strong>{inventory.items.filter(item => compareOwnedEquipment(item.instanceId, inventory, equipmentCatalog, activeClassIds) === "inferior").length} équipement(s) strictement inférieur(s)</strong></div>
            <p>Les objets présentant des compromis de statistiques sont exclus de la sélection automatique.</p>
            <button className="small-action" disabled={!inventory.items.some(item => compareOwnedEquipment(item.instanceId, inventory, equipmentCatalog, activeClassIds) === "inferior")} onClick={() => setSelectedRecycleIds(inventory.items.filter(item => compareOwnedEquipment(item.instanceId, inventory, equipmentCatalog, activeClassIds) === "inferior" && (loot.dismantleRarities ?? ["common", "uncommon", "rare", "epic", "legendary"]).includes(equipmentCatalog.find(definition => definition.id === item.definitionId)!.rarity)).map(item => item.instanceId))}>Sélectionner les équipements inférieurs</button>
          </div>
          <div className="inventory-list">
            <div className="passive-heading">
              <div><span className="eyebrow">OBJETS RECYCLABLES · INVENTAIRE</span><strong>{selectedRecycleIds.length} sélectionné(s)</strong></div>
              <button className="small-action" disabled={inventory.items.every(item => Object.values(inventory.equippedBySlot).includes(item.instanceId))} onClick={() => {
                const eligible = inventory.items.filter(item => !Object.values(inventory.equippedBySlot).includes(item.instanceId)).map(item => item.instanceId);
                setSelectedRecycleIds(eligible);
              }}>Tout sélectionner</button>
            </div>
            {inventory.items.length === 0 ? <p className="empty-loot">Aucun objet en inventaire.</p> : inventory.items.map(item => {
              const definition = equipmentCatalog.find(entry => entry.id === item.definitionId);
              if (!definition) return null;
              const equippedSlot = (Object.entries(inventory.equippedBySlot) as [EquipmentSlot, string | undefined][])
                .find(([, equippedId]) => equippedId === item.instanceId)?.[0];
              const equipped = equippedSlot !== undefined;
              const selected = selectedRecycleIds.includes(item.instanceId);
              return <div className="inventory-item" key={item.instanceId}>
                <label className="recycle-select">
                  <input type="checkbox" checked={selected} disabled={equipped} onChange={event => setSelectedRecycleIds(current => event.target.checked ? [...current, item.instanceId] : current.filter(id => id !== item.instanceId))} />
                  <span><strong className={definition.rarity}>{definition.name}</strong><small>{SLOT_LABELS[definition.slot]} · {RARITY_LABELS[definition.rarity]} · {formatBigValue(getRecycleValue(definition.rarity))} CRÉDITS</small></span>
                </label>
                {equipped && equippedSlot
                  ? <div className="equipped-protection-actions">
                      <span className="equipped-label">ÉQUIPÉ · PROTÉGÉ</span>
                      <button className="small-action" onClick={() => onUnequip(equippedSlot)}>Déséquiper</button>
                    </div>
                  : null}
              </div>;
            })}
            <button className="small-action recycle-action recycle-bulk-action" disabled={selectedRecycleIds.length === 0} onClick={() => onRecycleItems(selectedRecycleIds)}>
              Recycler la sélection ({selectedRecycleIds.length})
            </button>
          </div>
          <div className="inventory-list">
            <span className="eyebrow">HISTORIQUE DES BUTINS</span>
            {loot.drops.length === 0 ? <p className="empty-loot">Aucune récompense pour le moment. Éliminez un ennemi pour obtenir des crédits et une chance d'objet.</p> : [...loot.drops].reverse().map(drop => {
              const definition = equipmentCatalog.find(item => item.id === drop.definitionId);
              const owned = inventory.items.find(item => item.instanceId === drop.instanceId);
              return <div className="inventory-item" key={drop.instanceId}>
                <div><strong className={definition?.rarity ?? "common"}>{definition?.name ?? "Objet inconnu"}</strong><small>{enemyNameById(drop.sourceId)} · #{drop.obtainedAtSequence}{owned?.affixes?.length ? " · " + owned.affixes.map(affix => "+" + (affix.exactIntegerValue ?? formatBigValue(affix.value)) + " " + EQUIPMENT_STAT_LABELS[affix.stat]).join(" · ") : ""}</small></div>
                <span className="equipped-label">{drop.recycled ? "RECYCLÉ · +" + formatBigValue(drop.recycleCreditsAwarded ?? getRecycleValue(definition?.rarity ?? "common")) : owned ? "INVENTAIRE" : "CONSERVÉ"}</span>
              </div>;
            })}
          </div>
          {(loot.recycledItems?.length ?? 0) > 0 && <div className="inventory-list">
            <span className="eyebrow">HISTORIQUE DU RECYCLAGE</span>
            {[...(loot.recycledItems ?? [])].reverse().map(item => {
              const definition = equipmentCatalog.find(entry => entry.id === item.definitionId);
              return <div className="inventory-item" key={item.instanceId}>
                <div><strong className={item.rarity}>{definition?.name ?? "Objet inconnu"}</strong><small>{enemyNameById(item.sourceId)} · {RARITY_LABELS[item.rarity]}</small></div>
                <span className="equipped-label">+{formatBigValue(item.creditsAwarded)} CRÉDITS</span>
              </div>;
            })}
          </div>}
        </section>
      ) : screen === "skills" ? (
        <section className="inventory-card">
          <div className="section-heading"><div><span className="eyebrow">CONFIGURATION AUTOMATIQUE</span><h2>Compétences</h2></div><span className="inventory-count">6 EMPLACEMENTS</span></div>
          <div className="class-selection-section">
            <div className="passive-heading">
              <div><span className="eyebrow">PROGRESSION DU HÉROS</span><strong>Classes du build</strong></div>
              <span>{activeClassIds.length}/{maxActiveClassSlots} EMPLACEMENTS</span>
            </div>
            <div className="class-selection-list">
              {classCatalog.map(definition => {
                const unlocked = character.unlockedClassIds.includes(definition.id);
                const active = activeClassIds.includes(definition.id);
                const playable = definition.playable === true;
                const full = !active && activeClassIds.length >= maxActiveClassSlots;
                const status = active ? "ACTIVE" : !unlocked ? "NIVEAU " + (definition.unlockLevel ?? "?") : !playable ? "EN DÉVELOPPEMENT" : full ? "EMPLACEMENTS PLEINS" : "ACTIVER";
                return <button key={definition.id} className={`class-selection-card ${active ? "active" : ""} ${!unlocked || !playable ? "locked" : ""}`}
                  disabled={!unlocked || !playable || full || (active && activeClassIds.length === 1)}
                  onClick={() => onToggleClass(definition.id)}>
                  <span><strong>{definition.name}</strong><small>{definition.role}</small></span>
                  <em>{status}</em>
                </button>;
              })}
            </div>
            <p className="class-progression-note">Niveau et expérience partagés entre les classes. Le changement est gratuit ; chaque classe conserve ses spécialisations, ses compétences et sa ressource.</p>
            {classModifierResult.activeSynergies.length > 0 && <div className="class-synergy-list">
              <span className="eyebrow">SYNERGIES HYBRIDES ACTIVES</span>
              {classModifierResult.activeSynergies.map(synergy => <div className="class-synergy-card" key={synergy.id}>
                <strong>{synergy.name}</strong><small>{synergy.description}</small>
              </div>)}
            </div>}
          </div>
          <div className="specialization-section">
            <span className="eyebrow">SPÉCIALISATIONS DES CLASSES ACTIVES</span>
            {activeClassIds.map(classId => {
              const definition = classCatalog.find(item => item.id === classId);
              const progress = character.classProgress[classId];
              return <div className="class-specialization-group" key={classId}>
                <strong>{definition?.name ?? classId}</strong>
                <div className="specialization-list">
                  {definition?.specializations.map(specialization => {
                    const unlocked = progress?.unlockedSpecializationIds.includes(specialization.id) ?? false;
                    const active = progress?.activeSpecializationId === specialization.id;
                    return <button key={specialization.id} className={'specialization-card ' + (active ? 'active' : '') + (unlocked ? '' : ' locked')} disabled={!unlocked || active} onClick={() => onSelectSpecialization(classId, specialization.id)}>
                      <span><strong>{specialization.name}</strong><small>{specialization.description}</small></span>
                      <em>{active ? "ACTIVE" : unlocked ? "SÉLECTIONNER" : "NIVEAU " + specialization.unlockLevel}</em>
                    </button>;
                  })}
                </div>
              </div>;
            })}
          </div>
          <div className="passive-section">
            <div className="passive-heading">
              <div><span className="eyebrow">ARBRES DE TALENTS DES CLASSES ACTIVES</span><strong>Passifs du build</strong></div>
              <span>{pluralize(passivePointsAvailable, "point disponible", "points disponibles")}</span>
            </div>
            {([
              { id: "offense", label: "Dégâts et maîtrise" },
              { id: "defense", label: "Protection et contrôle" },
              { id: "resource", label: "Ressources" },
              { id: "summoning", label: "Invocations" }
            ] as const).map(branch => {
              const branchPassives = classPassiveCatalog.filter(passive =>
                activeClassIds.includes(passive.classId) && passive.branchId === branch.id
              );
              if (branchPassives.length === 0) return null;
              return <div className="passive-branch" key={branch.id}>
                <div className="passive-branch-heading"><strong>{branch.label}</strong><small>{branchPassives.length} TALENT(S)</small></div>
                <div className="passive-list">
                  {branchPassives.map(passive => {
                    const selected = passiveIdsForDisplay.includes(passive.id);
                    const prerequisitesMet = (passive.prerequisiteIds ?? []).every(id => passiveIdsForDisplay.includes(id));
                    const hasSelectedDependents = classPassiveCatalog.some(other =>
                      passiveIdsForDisplay.includes(other.id) && (other.prerequisiteIds ?? []).includes(passive.id)
                    );
                    const disabled = selected ? hasSelectedDependents : !prerequisitesMet || passivePointsAvailable < passive.pointCost;
                    return <button key={passive.id} className={`passive-card ${selected ? "active" : ""} ${disabled ? "locked" : ""}`}
                      disabled={disabled} onClick={() => onPassiveToggle(passive.id, !selected)}>
                      <span><strong>{passive.name}</strong><small>{passive.description}</small></span>
                      <em>{selected ? "ACTIF" : !prerequisitesMet ? "PRÉREQUIS" : pluralize(passive.pointCost, "point", "points")}</em>
                    </button>;
                  })}
                </div>
              </div>;
            })}
          </div>
          <p className="skill-config-intro">Les compétences sont évaluées automatiquement pendant le combat. L'ordre des emplacements définit leur priorité ; chaque classe dépense sa propre ressource et conserve ses cooldowns.</p>
          <div className="skill-slot-list">
            {skillSlotsForDisplay.map((skillId, index) => {
              const selected = classSkillCatalog.find(skill => skill.id === skillId);
              return <label className="skill-slot-row" key={index}>
                <span className="skill-slot-index">PRIORITÉ {index + 1}</span>
                <select className="skill-slot-select" value={skillId ?? ""} onChange={event => onSkillSlotChange(index, event.target.value || null)}>
                  <option value="">Emplacement vide</option>
                  {skillId && !activeClassSkills.some(skill => skill.id === skillId) && <option value={skillId} disabled>{classSkillCatalog.find(skill => skill.id === skillId)?.name ?? skillId} · classe ou spécialisation inactive</option>}
                  {activeClassSkills.map(skill => {
                    const usedElsewhere = skillSlotsForDisplay.some((other, otherIndex) => otherIndex !== index && other === skill.id);
                    return <option key={skill.id} value={skill.id} disabled={usedElsewhere}>{skill.name ?? skill.id}</option>;
                  })}
                </select>
                <span className="skill-slot-description">{selected ? selected.name ?? selected.id : "Aucune compétence active"}</span>
              </label>;
            })}
          </div>
        </section>
      ) : screen === "world" ? (
        <section className="inventory-card world-screen">
          <div className="section-heading"><div><span className="eyebrow">EXPLORATION</span><h2>Monde connu</h2></div><span className="inventory-count">{worldState.unlockedZoneIds.length}/{zoneCatalog.length} ZONES</span></div>
          <p className="skill-config-intro">Les zones se débloquent avec le niveau partagé du héros. Chaque zone contient une suite d'ennemis et un boss.</p>
          <div className="zone-list">
            {zoneCatalog.map(zone => {
              const unlocked = worldState.unlockedZoneIds.includes(zone.id);
              const active = worldState.activeZoneId === zone.id;
              return <article className={`zone-card ${active ? "active" : ""} ${unlocked ? "" : "locked"}`} key={zone.id}>
                <div className="zone-card-heading"><div><span className="eyebrow">ZONE · NIVEAU {zone.requiredLevel}+</span><h3>{zone.name}</h3></div><span className="zone-state">{active ? "ACTIVE" : unlocked ? "DÉBLOQUÉE" : "VERROUILLÉE"}</span></div>
                <p>{zone.description}</p>
                <div className="zone-enemies">{zone.enemyIds.map(enemyId => {
                  const enemy = enemyCatalog.find(item => item.id === enemyId)!;
                  return <span key={enemy.id} className={`enemy-chip ${enemy.rarity}`}>{enemy.name}</span>;
                })}</div>
                <button className="small-action zone-action" disabled={!unlocked || active} onClick={() => onSelectZone(zone.id)}>{active ? "Zone actuelle" : unlocked ? "Explorer cette zone" : "Niveau " + zone.requiredLevel + " requis"}</button>
              </article>;
            })}
          </div>
        </section>
      ) : (
        <section className="inventory-card settings-screen">
          <div className="section-heading"><div><span className="eyebrow">DONNÉES LOCALES</span><h2>Sauvegarde</h2></div><span className="inventory-count">VERSION 10</span></div>
          <p className="skill-config-intro">La progression est conservée sur cet appareil dans IndexedDB. Exportez régulièrement un fichier de sauvegarde pour pouvoir la transférer ou la restaurer après un changement d’appareil ou un effacement des données du navigateur.</p>
          <div className="save-transfer-actions">
            <button className="save-transfer-button" disabled={!isLoaded || saveStatus === "loading" || saveStatus === "saving"} onClick={() => void exportSave()}>Exporter la sauvegarde</button>
            <button className="save-transfer-button secondary" disabled={!isLoaded || saveStatus === "loading" || saveStatus === "saving"} onClick={() => saveImportInput.current?.click()}>Importer une sauvegarde</button>
            <input ref={saveImportInput} type="file" accept=".json,application/json" className="save-import-input" onChange={event => void importSaveFile(event.target.files?.[0])} />
          </div>
          <p className="save-transfer-message" role="status" aria-live="polite">{saveTransferMessage || "L’import remplace la progression locale après confirmation. Les exports des versions 1 à 10 sont validés puis migrés au redémarrage."}</p>
          <div className="save-transfer-warning"><strong>À retenir</strong><span>Le cache hors ligne de l’application et la sauvegarde de progression sont deux données distinctes. Effacer les données du site peut supprimer la progression locale ; gardez un export externe.</span></div>
        </section>
      )}
      <nav className="bottom-nav" aria-label="Navigation principale">
        {([
          ["combat", "⚔︎", "Combat"],
          ["inventory", "♙", "Héros"],
          ["skills", "✦", "Talents"],
          ["loot", "◈", "Butin"],
          ["world", "◎", "Monde"]
        ] as const).map(([target, icon, label]) => (
          <button key={target} className={screen === target ? "selected" : ""} aria-current={screen === target ? "page" : undefined} onClick={() => setScreen(target)}>
            <b aria-hidden="true">{icon}</b>{label}
          </button>
        ))}
      </nav>
    </main>
  );
}

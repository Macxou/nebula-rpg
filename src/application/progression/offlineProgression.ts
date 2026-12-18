import { bigValue, addBigValues, type BigValue } from "../../domain/combat/bigValue";
import { createCombatState } from "../../domain/combat/combat";
import { advanceCombatWithSkills, createSkillCombatState } from "../../domain/skills/skillCombat";
import type { SkillDefinition, SkillLoadoutEntry } from "../../domain/skills/automaticSkill";
import type { ProcDefinition } from "../../domain/combat/events";
import type { SummonScalingModifiers } from "../../domain/summons/summons";
import { grantCombatExperienceRewards } from "../../domain/progression/combatRewards";
import { unlockAvailableSpecializations } from "../../domain/character/character";
import { rollLoot, type LootState } from "../../domain/loot/loot";
import type { CharacterState } from "../../domain/character/character";
import type { EquipmentState } from "../../domain/equipment/equipment";
import type { CombatState } from "../../domain/combat/combat";
import { DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS, type CombatSpecializationModifiers, type SkillCombatState } from "../../domain/skills/skillCombat";
import type { WorldState } from "../../domain/world/world";
import { advanceWorldEncounter, getCurrentEnemy, unlockAvailableZones } from "../../domain/world/world";
import { applyEquipmentStatsToCombat } from "../equipment/applyEquipmentStatsToCombat";
import { getSkillsForBuild } from "../../content/classes/classSkills";
import { enemyCatalog, zoneCatalog } from "../../content/world/zones";
import { affixCatalog, equipmentCatalog, lootTableCatalog } from "../../content/items/catalog";

export interface OfflineProgressInput {
  elapsedMs: number;
  combat: CombatState;
  skillCombat: SkillCombatState;
  character: CharacterState;
  inventory: EquipmentState;
  loot: LootState;
  world: WorldState;
  loadout: readonly SkillLoadoutEntry[];
  combatModifiers?: CombatSpecializationModifiers;
  skills?: readonly SkillDefinition[];
  procDefinitions?: readonly ProcDefinition[];
  summonScaling?: SummonScalingModifiers;
}
export interface OfflineProgressReport {
  elapsedMsConsumed: number;
  encountersDefeated: number;
  experienceAwarded: BigValue;
  creditsAwarded: BigValue;
  itemsAwarded: number;
  haltedByDefeat: boolean;
}
export interface OfflineProgressResult {
  combat: CombatState;
  skillCombat: SkillCombatState;
  character: CharacterState;
  inventory: EquipmentState;
  loot: LootState;
  world: WorldState;
  report: OfflineProgressReport;
}

/**
 * Advances the exact online combat rules for the supplied elapsed time.
 * Callers should schedule large elapsed periods in bounded time slices; this function
 * has no gameplay-duration cap and preserves rewards and encounter transitions.
 */
export function simulateOfflineProgress(input: OfflineProgressInput): OfflineProgressResult {
  if (!Number.isFinite(input.elapsedMs) || input.elapsedMs < 0) {
    throw new RangeError("Offline elapsed time must be finite and non-negative");
  }

  let remainingMs = input.elapsedMs;
  let combat = input.combat;
  let skillCombat = input.skillCombat;
  let character = input.character;
  let inventory = input.inventory;
  let loot = input.loot;
  let world = input.world;
  let elapsedMsConsumed = 0;
  let encountersDefeated = 0;
  let experienceAwarded = bigValue(0);
  let creditsAwarded = bigValue(0);
  let itemsAwarded = 0;
  let haltedByDefeat = false;

  while (remainingMs > 0) {
    if (skillCombat.playerDefeated) {
      haltedByDefeat = true;
      break;
    }

    // A kill may have been saved after its rewards were granted but before the next fight started.
    if (combat.defeated) {
      world = advanceWorldEncounter(world, zoneCatalog);
      const nextEnemy = getCurrentEnemy(world, zoneCatalog, enemyCatalog);
      const activeBuild = character.builds[character.activeBuildId];
      combat = applyEquipmentStatsToCombat(
        createCombatState({ health: nextEnemy.health, damage: nextEnemy.damage }),
        inventory,
        activeBuild?.classIds ?? ["arcanist"]
      );
      skillCombat = createSkillCombatState(nextEnemy.attacksPerSecond, character.unlockedClassIds);
      continue;
    }

    const activeEnemy = getCurrentEnemy(world, zoneCatalog, enemyCatalog);
    const result = advanceCombatWithSkills(
      combat,
      skillCombat,
      remainingMs,
      input.loadout,
      input.skills ?? getSkillsForBuild(character, character.activeBuildId),
      input.combatModifiers ?? DEFAULT_COMBAT_SPECIALIZATION_MODIFIERS,
      input.procDefinitions ?? [],
      activeEnemy.bossPhases ?? [],
      input.summonScaling
    );
    const consumed = result.combat.elapsedMs - combat.elapsedMs;
    if (!Number.isFinite(consumed) || consumed < 0 || consumed > remainingMs) {
      throw new Error("Offline combat returned an invalid elapsed-time delta");
    }

    combat = result.combat;
    skillCombat = result.skills;
    remainingMs -= consumed;
    elapsedMsConsumed += consumed;

    if (skillCombat.playerDefeated) {
      haltedByDefeat = true;
      break;
    }

    const defeatedEvents = result.events.filter(event => event.type === "enemy-defeated");
    if (defeatedEvents.length > 0) {
      const defeatedEnemy = getCurrentEnemy(world, zoneCatalog, enemyCatalog);
      const lootTable = lootTableCatalog.find(table => table.id === defeatedEnemy.lootTableId);
      if (!lootTable) throw new Error("No loot table is registered for enemy: " + defeatedEnemy.id);
      character = unlockAvailableSpecializations(grantCombatExperienceRewards(character, defeatedEvents, defeatedEnemy.experienceReward));
      experienceAwarded = addBigValues(experienceAwarded, defeatedEnemy.experienceReward);
      for (const event of defeatedEvents) {
        const reward = rollLoot(
          loot,
          inventory,
          lootTable,
          defeatedEnemy.id,
          (Number(BigInt(event.id) % 0xFFFFFFFFn) + loot.nextDropSequence) >>> 0,
          equipmentCatalog,
          affixCatalog,
          character.builds[character.activeBuildId]?.classIds ?? ["arcanist"]
        );
        loot = reward.state;
        inventory = reward.inventory;
        creditsAwarded = addBigValues(creditsAwarded, reward.creditsAwarded);
        itemsAwarded += reward.drops.length;
      }
      encountersDefeated += defeatedEvents.length;
      world = unlockAvailableZones(world, character.level, zoneCatalog);
      world = advanceWorldEncounter(world, zoneCatalog);
      const nextEnemy = getCurrentEnemy(world, zoneCatalog, enemyCatalog);
      const activeBuild = character.builds[character.activeBuildId];
      combat = applyEquipmentStatsToCombat(
        createCombatState({ health: nextEnemy.health, damage: nextEnemy.damage }),
        inventory,
        activeBuild?.classIds ?? ["arcanist"]
      );
      skillCombat = createSkillCombatState(nextEnemy.attacksPerSecond, character.unlockedClassIds);
      continue;
    }

    if (consumed === 0) {
      throw new Error("Offline combat simulation made no progress");
    }
  }

  return {
    combat,
    skillCombat,
    character,
    inventory,
    loot,
    world,
    report: {
      elapsedMsConsumed,
      encountersDefeated,
      experienceAwarded,
      creditsAwarded,
      itemsAwarded,
      haltedByDefeat
    }
  };
}

import { describe, expect, it } from "vitest";
import { bigValue, toNumber } from "../../domain/shared/bigValue";
import { createCharacterState, experienceRequiredForLevel, getPlayerStats, grantSharedExperience } from "../../domain/character/character";
import { createCombatState } from "../../domain/combat/combat";
import { createTurnBasedCombat, resolvePlayerTurn, type CombatUnit } from "../../domain/combat/turnBasedCombat";
import { getCurrentEnemy, unlockAvailableZones } from "../../domain/world/world";
import {
  advanceGame, advanceGameForDuration, createInitialGameState, maximumWorldTier, reviveGame,
  selectGameWorldTier, selectGameZone, equipGameItem, unequipGameItem, dismantleGameItem,
  syncTurnBasedCombatState, rewardTurnBasedVictory, startTurnBasedEncounter, resolveGameTurn
} from "./game";

describe("application game loop", () => {
  it("rewards an enemy defeat and starts the next encounter", () => {
    const result = advanceGame(createInitialGameState(42), 5_000);
    expect(result.state.totalEnemiesDefeated).toBe(1);
    expect(result.state.inventory).toHaveLength(1);
    expect(result.state.inventory[0].id).toBe("item-1");
    expect(result.state.nextItemId).toBe(2);
    expect(result.state.credits).toEqual(bigValue(5));
    expect(result.state.character.experience).toEqual(bigValue(25));
    expect(result.state.combat.enemyId).toBe("astral-wraith");
    expect(result.events.some(event => event.type === "enemy-defeated")).toBe(true);
  });
  it("generates deterministic loot and persists the random sequence", () => {
    const initial = createInitialGameState(42);
    const first = advanceGame(initial, 5_000).state;
    const repeated = advanceGame(initial, 5_000).state;
    expect(first.inventory).toEqual(repeated.inventory);
    expect(first.world.randomState).toBe(repeated.world.randomState);
    expect(first.nextItemId).toBe(repeated.nextItemId);
  });
  it("uses the same deterministic rules for elapsed-time catch-up", () => {
    const initial = createInitialGameState(42);
    const caughtUp = advanceGameForDuration(initial, 10_000);
    const split = advanceGame(advanceGame(initial, 5_000).state, 5_000).state;
    expect(caughtUp.totalEnemiesDefeated).toBe(split.totalEnemiesDefeated);
    expect(caughtUp.character.experience).toEqual(split.character.experience);
    expect(caughtUp.credits).toEqual(split.credits);
    expect(caughtUp.inventory).toEqual(split.inventory);
    expect(caughtUp.combat.enemyId).toBe(split.combat.enemyId);
    expect(toNumber(caughtUp.combat.playerHp)).toBeCloseTo(toNumber(split.combat.playerHp), 8);
  });
  it("applies equipped item bonuses and protects equipped items from dismantling", () => {
    const initial=createInitialGameState(42);
    const item={id:"gear-1",name:"Arme rare",slot:"mainHand" as const,rarity:"rare" as const,itemLevel:1,attackBonus:bigValue(12),healthBonus:bigValue(8)};
    const equipped=equipGameItem({...initial,inventory:[item]},item.id);
    expect(equipped.equipment.mainHand).toBe(item.id);
    expect(equipped.combat.playerDamage).toEqual(bigValue(54));
    expect(dismantleGameItem(equipped,item.id)).toBe(equipped);
    const advanced = advanceGame(equipped, 5_000).state;
    expect(toNumber(advanced.combat.playerHp)).toBeGreaterThan(toNumber(getPlayerStats(advanced.character.level).maxHealth));
    expect(advanced.combat.playerMaxHp).toEqual(bigValue(158));
  });
  it("replaces equipment without losing the previous item and supports unequipping", () => {
    const initial = createInitialGameState(42);
    const first = { id: "gear-1", name: "Première arme", slot: "mainHand" as const, rarity: "rare" as const, itemLevel: 1, attackBonus: bigValue(12), healthBonus: bigValue(0) };
    const second = { ...first, id: "gear-2", name: "Seconde arme", attackBonus: bigValue(5) };
    const withFirst = equipGameItem({ ...initial, inventory: [first, second] }, first.id);
    const withSecond = equipGameItem(withFirst, second.id);
    expect(withSecond.equipment.mainHand).toBe(second.id);
    expect(withSecond.inventory).toHaveLength(2);
    expect(withSecond.combat.playerDamage).toEqual(bigValue(47));
    const withoutWeapon = unequipGameItem(withSecond, "mainHand");
    expect(withoutWeapon.equipment.mainHand).toBeUndefined();
    expect(withoutWeapon.combat.playerDamage).toEqual(bigValue(42));
  });

  it("dismantles unequipped loot into materials", () => {
    const initial=createInitialGameState(42);
    const item={id:"gear-2",name:"Armure rare",slot:"chest" as const,rarity:"rare" as const,itemLevel:1,attackBonus:bigValue(1),healthBonus:bigValue(10)};
    const result=dismantleGameItem({...initial,inventory:[item]},item.id);
    expect(result.inventory).toEqual([]);
    expect(result.materials).toEqual({scrap:2,arcaneDust:1,primalCore:0});
  });


  it("starts a turn-based encounter with the current enemy and starter invocation", () => {
    const initial = createInitialGameState(42);
    const encounter = startTurnBasedEncounter(initial);
    expect(encounter.player.id).toBe("player");
    expect(encounter.summons.map(summon => summon.id)).toEqual(["ember-wisp"]);
    expect(encounter.enemies.map(target => target.id)).toEqual([initial.combat.enemyId]);
    expect(encounter.status).toBe("player-turn");
  });


  it("rejects projecting a multi-enemy encounter into the single-enemy save schema", () => {
    const initial = createInitialGameState(42);
    const enemy = getCurrentEnemy(initial.world);
    const player: CombatUnit = {
      id: "player",
      name: "Voyageur",
      health: initial.combat.playerHp,
      maxHealth: initial.combat.playerMaxHp,
      attackDamage: initial.combat.playerDamage
    };
    const first = { id: enemy.id, name: enemy.name, health: enemy.health, maxHealth: enemy.health, attackDamage: enemy.damage };
    const second = { ...first, id: "second-enemy", name: "Deuxième créature" };
    const battle = createTurnBasedCombat(player, [], [first, second]);
    expect(() => syncTurnBasedCombatState(initial, battle)).toThrow("exactly one enemy");
  });


  it("resolves a turn through the application use case and commits rewards atomically", () => {
    const initial = createInitialGameState(42);
    const battle = startTurnBasedEncounter(initial);
    const target = { ...battle.enemies[0], health: bigValue(1), maxHealth: bigValue(1) };
    const result = resolveGameTurn(
      initial,
      { ...battle, enemies: [target] },
      { type: "attack", targetId: target.id }
    );

    expect(result.outcome).toBe("victory");
    expect(result.battle).toBeNull();
    expect(result.game.totalEnemiesDefeated).toBe(1);
    expect(result.events[result.events.length - 1]?.type).toBe("victory");
  });

  it("persists turn-based combat health and grants victory rewards exactly once", () => {
    const initial = createInitialGameState(42);
    const enemy = getCurrentEnemy(initial.world);
    const player: CombatUnit = {
      id: "player",
      name: "Voyageur",
      health: initial.combat.playerHp,
      maxHealth: initial.combat.playerMaxHp,
      attackDamage: initial.combat.playerDamage
    };
    const target: CombatUnit = {
      id: enemy.id,
      name: enemy.name,
      health: bigValue(1),
      maxHealth: bigValue(1),
      attackDamage: enemy.damage
    };
    const battle = createTurnBasedCombat(player, [], [target]);
    const victory = resolvePlayerTurn(battle, { type: "attack", targetId: enemy.id }).state;
    const persisted = syncTurnBasedCombatState(initial, victory);

    expect(persisted.combat.enemyDefeated).toBe(true);
    expect(() => rewardTurnBasedVictory(initial)).toThrow("confirmed");
    const rewarded = rewardTurnBasedVictory(persisted);
    expect(rewarded.totalEnemiesDefeated).toBe(1);
    expect(rewarded.character.experience).toEqual(enemy.experienceReward);
    expect(rewarded.credits).toEqual(enemy.creditsReward);
    expect(rewarded.combat.enemyId).not.toBe(enemy.id);
    expect(rewarded.inventory).toHaveLength(1);
    expect(rewarded.nextItemId).toBe(2);
    expect(() => rewardTurnBasedVictory(rewarded)).toThrow("confirmed");
  });

  it("persists a turn-based defeat without removing permanent progress", () => {
    const initial = createInitialGameState(42);
    const enemy = getCurrentEnemy(initial.world);
    const player: CombatUnit = {
      id: "player",
      name: "Voyageur",
      health: bigValue(1),
      maxHealth: initial.combat.playerMaxHp,
      attackDamage: initial.combat.playerDamage
    };
    const target: CombatUnit = {
      id: enemy.id,
      name: enemy.name,
      health: enemy.health,
      maxHealth: enemy.health,
      attackDamage: bigValue(10)
    };
    const battle = createTurnBasedCombat(player, [], [target]);
    const defeat = resolvePlayerTurn(battle, { type: "defend" }).state;
    const persisted = syncTurnBasedCombatState(initial, defeat);

    expect(persisted.combat.playerDefeated).toBe(true);
    expect(persisted.totalEnemiesDefeated).toBe(initial.totalEnemiesDefeated);
    expect(persisted.inventory).toEqual(initial.inventory);
  });

  it("requires the correct level for zones and world tiers", () => {
    const initial = createInitialGameState(42);
    expect(() => selectGameZone(initial, "fractured-gardens")).toThrow("locked");
    expect(() => selectGameWorldTier(initial, 2)).toThrow("locked");
    const character = grantSharedExperience(createCharacterState(), experienceRequiredForLevel(11));
    const unlockedWorld = unlockAvailableZones(initial.world, character.level);
    const levelled = { ...initial, character, world: unlockedWorld, combat: createCombatState(character, getCurrentEnemy(unlockedWorld)) };
    expect(maximumWorldTier(levelled)).toBe(2);
    expect(selectGameWorldTier(levelled, 2).world.worldTier).toBe(2);
    expect(selectGameZone(levelled, "fractured-gardens").world.activeZoneId).toBe("fractured-gardens");
  });
  it("allows a defeated character to revive without losing progression", () => {
    const initial = createInitialGameState(42);
    const defeated = {
      ...initial,
      combat: { ...initial.combat, enemyHp: bigValue(10_000), enemyDamage: bigValue(10_000), nextEnemyAttackAtMs: 800 }
    };
    const dead = advanceGame(defeated, 800).state;
    expect(dead.combat.playerDefeated).toBe(true);
    const revived = reviveGame(dead);
    expect(revived.combat.playerDefeated).toBe(false);
    expect(revived.combat.playerHp).toEqual(revived.combat.playerMaxHp);
    expect(revived.totalEnemiesDefeated).toBe(0);
  });
});

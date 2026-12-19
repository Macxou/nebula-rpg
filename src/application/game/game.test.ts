import { describe, expect, it } from "vitest";
import { bigValue, toNumber } from "../../domain/shared/bigValue";
import { createCharacterState, experienceRequiredForLevel, getPlayerStats, grantSharedExperience } from "../../domain/character/character";
import { createCombatState } from "../../domain/combat/combat";
import { createTurnBasedCombat, resolvePlayerTurn, type CombatUnit } from "../../domain/combat/turnBasedCombat";
import { getCurrentEnemy, unlockAvailableZones } from "../../domain/world/world";
import {
  createInitialGameState,
  maximumWorldTier,
  reviveGame,
  selectGameWorldTier,
  selectGameZone,
  equipGameItem,
  unequipGameItem,
  dismantleGameItem,
  startTurnBasedEncounter,
  syncTurnBasedCombatState,
  rewardTurnBasedVictory,
  resolveGameTurn,
  transitionGameExplorationArea,
  updateGameExplorationPosition
} from "./game";

describe("application game progression", () => {
  it("transitions between the village and the wilderness with deterministic entry points", () => {
    const initial = createInitialGameState(42);
    const wild = transitionGameExplorationArea(initial, "wild-marches");

    expect(wild.exploration.areaId).toBe("wild-marches");
    expect(wild.exploration.position).toEqual({ x: 120, y: 610 });
    expect(wild.world.activeZoneId).toBe("wild-marches");
    expect(getCurrentEnemy(wild.world).id).toBe("marches-stalker");
    expect(transitionGameExplorationArea(wild, "brumeterre").exploration)
      .toEqual(expect.objectContaining({ areaId: "brumeterre", position: { x: 930, y: 665 } }));
    expect(initial.exploration.areaId).toBe("brumeterre");
    expect(initial.world.activeZoneId).toBe("forgotten-sanctuary");
  });

  it("updates and validates the persisted exploration position", () => {
    const initial = createInitialGameState(42);
    const moved = updateGameExplorationPosition(initial, { x: 123.7, y: 456.2 });

    expect(moved.exploration.position).toEqual({ x: 124, y: 456 });
    const movedBack = transitionGameExplorationArea(
      transitionGameExplorationArea(moved, "wild-marches"),
      "brumeterre"
    );
    expect(movedBack.exploration.position).toEqual({ x: 124, y: 456 });
    expect(() => updateGameExplorationPosition(initial, { x: Number.NaN, y: 0 })).toThrow("finite");
  });


  it("starts a turn-based encounter with the current enemy and starter invocation", () => {
    const initial = createInitialGameState(42);
    const encounter = startTurnBasedEncounter(initial);

    expect(encounter.player.id).toBe("player");
    expect(encounter.summons.map(summon => summon.id)).toEqual(["ember-wisp"]);
    expect(encounter.enemies.map(target => target.id)).toEqual([initial.combat.enemyId]);
    expect(encounter.status).toBe("player-turn");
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
    expect(result.game.character.experience).toEqual(getCurrentEnemy(initial.world).experienceReward);
    expect(result.game.credits).toEqual(getCurrentEnemy(initial.world).creditsReward);
    expect(result.game.combat.enemyId).not.toBe(initial.combat.enemyId);
    expect(result.events[result.events.length - 1]?.type).toBe("victory");
  });

  it("grants deterministic loot once and rejects duplicate reward attribution", () => {
    const initial = createInitialGameState(42);
    const battle = startTurnBasedEncounter(initial);
    const target = { ...battle.enemies[0], health: bigValue(1), maxHealth: bigValue(1) };
    const victory = resolvePlayerTurn({ ...battle, enemies: [target] }, { type: "attack", targetId: target.id }).state;
    const persisted = syncTurnBasedCombatState(initial, victory);

    expect(persisted.combat.enemyDefeated).toBe(true);
    expect(() => rewardTurnBasedVictory(initial)).toThrow("confirmed");

    const rewarded = rewardTurnBasedVictory(persisted);
    expect(rewarded.totalEnemiesDefeated).toBe(1);
    expect(rewarded.inventory).toHaveLength(1);
    expect(rewarded.inventory[0].id).toBe("item-1");
    expect(rewarded.nextItemId).toBe(2);
    expect(() => rewardTurnBasedVictory(rewarded)).toThrow("confirmed");
  });

  it("persists turn-based player and enemy health after each completed turn", () => {
    const initial = createInitialGameState(42);
    const battle = startTurnBasedEncounter(initial);
    const result = resolvePlayerTurn(battle, { type: "attack", targetId: battle.enemies[0].id });
    const persisted = syncTurnBasedCombatState(initial, result.state);

    expect(persisted.combat.playerHp).toEqual(result.state.player.health);
    expect(persisted.combat.enemyHp).toEqual(result.state.enemies[0].health);
    expect(persisted.combat.playerDefeated).toBe(false);
    expect(persisted.combat.enemyDefeated).toBe(false);
  });

  it("persists defeat without removing permanent progression", () => {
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

  it("applies equipped item bonuses and protects equipped items from dismantling", () => {
    const initial = createInitialGameState(42);
    const item = { id: "gear-1", name: "Arme rare", slot: "mainHand" as const, rarity: "rare" as const, itemLevel: 1, attackBonus: bigValue(12), healthBonus: bigValue(8) };
    const equipped = equipGameItem({ ...initial, inventory: [item] }, item.id);

    expect(equipped.equipment.mainHand).toBe(item.id);
    expect(equipped.combat.playerDamage).toEqual(bigValue(54));
    expect(equipped.combat.playerMaxHp).toEqual(bigValue(158));
    expect(dismantleGameItem(equipped, item.id)).toBe(equipped);

    const battle = startTurnBasedEncounter(equipped);
    const target = { ...battle.enemies[0], health: bigValue(1), maxHealth: bigValue(1) };
    const result = resolveGameTurn(equipped, { ...battle, enemies: [target] }, { type: "attack", targetId: target.id });
    expect(toNumber(result.game.combat.playerHp)).toBeGreaterThan(toNumber(getPlayerStats(result.game.character.level).maxHealth));
    expect(result.game.combat.playerMaxHp).toEqual(bigValue(158));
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
    const initial = createInitialGameState(42);
    const item = { id: "gear-2", name: "Armure rare", slot: "chest" as const, rarity: "rare" as const, itemLevel: 1, attackBonus: bigValue(1), healthBonus: bigValue(10) };
    const result = dismantleGameItem({ ...initial, inventory: [item] }, item.id);

    expect(result.inventory).toEqual([]);
    expect(result.materials).toEqual({ scrap: 2, arcaneDust: 1, primalCore: 0 });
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
    const dead = {
      ...initial,
      combat: { ...initial.combat, playerHp: bigValue(0), playerDefeated: true }
    };
    const revived = reviveGame(dead);

    expect(revived.combat.playerDefeated).toBe(false);
    expect(revived.combat.playerHp).toEqual(revived.combat.playerMaxHp);
    expect(revived.totalEnemiesDefeated).toBe(0);
  });
});

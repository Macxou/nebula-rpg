import { describe, expect, it } from "vitest";
import { createInitialGameState, startTurnBasedEncounter, syncTurnBasedCombatState } from "../../application/game/game";
import { resolvePlayerTurn } from "../../domain/combat/turnBasedCombat";
import {
  GAME_SAVE_STORAGE_KEY,
  LocalStorageGameSaveRepository
} from "./localStorageGameSaveRepository";

class MemoryStorage {
  private values = new Map<string, string>();

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }

  seed(key: string, value: string) {
    this.values.set(key, value);
  }
}

describe("LocalStorageGameSaveRepository", () => {
  it("round-trips a versioned game save", () => {
    const storage = new MemoryStorage();
    const repository = new LocalStorageGameSaveRepository(storage);
    const game = createInitialGameState(42);

    repository.save(game, 1_800_000_000_000);

    expect(repository.load()).toEqual({
      kind: "loaded",
      save: { version: 4, savedAt: 1_800_000_000_000, game }
    });
  });


  it("round-trips the player and enemy health after a turn-based action", () => {
    const storage = new MemoryStorage();
    const repository = new LocalStorageGameSaveRepository(storage);
    const initial = createInitialGameState(42);
    const battle = startTurnBasedEncounter(initial);
    const turn = resolvePlayerTurn(battle, { type: "attack", targetId: battle.enemies[0].id });
    const updated = syncTurnBasedCombatState(initial, turn.state);

    repository.save(updated, 300);
    const loaded = repository.load();

    expect(loaded.kind).toBe("loaded");
    if (loaded.kind === "loaded") {
      expect(loaded.save.game.combat.playerHp).toEqual(turn.state.player.health);
      expect(loaded.save.game.combat.enemyHp).toEqual(turn.state.enemies[0].health);
      expect(loaded.save.game.combat.playerDefeated).toBe(false);
      expect(loaded.save.game.combat.enemyDefeated).toBe(false);
    }
  });

  it("round-trips an equipped item and its material inventory", () => {
    const storage = new MemoryStorage();
    const repository = new LocalStorageGameSaveRepository(storage);
    const game = createInitialGameState(42);
    const item = { id: "item-1", name: "Arme rare", slot: "mainHand" as const, rarity: "rare" as const, itemLevel: 1, attackBonus: { mantissa: 12, exponent: 0 }, healthBonus: { mantissa: 8, exponent: 0 } };
    const equipped = { ...game, inventory: [item], nextItemId: 2, equipment: { mainHand: item.id }, materials: { scrap: 3, arcaneDust: 1, primalCore: 0 } };
    repository.save(equipped, 200);
    expect(repository.load()).toEqual({ kind: "loaded", save: { version: 4, savedAt: 200, game: equipped } });
  });

  it("reports an empty storage without creating a save", () => {
    const repository = new LocalStorageGameSaveRepository(new MemoryStorage());

    expect(repository.load()).toEqual({ kind: "empty" });
  });

  it("migrates version 1 saves by adding an empty inventory", () => {
    const storage = new MemoryStorage();
    const legacyGame = createInitialGameState(42) as unknown as Record<string, unknown>;
    delete legacyGame.inventory;
    delete legacyGame.nextItemId;
    storage.seed(GAME_SAVE_STORAGE_KEY, JSON.stringify({ version: 1, savedAt: 123, game: legacyGame }));

    const loaded = new LocalStorageGameSaveRepository(storage).load();
    expect(loaded.kind).toBe("loaded");
    if (loaded.kind === "loaded") {
      expect(loaded.save.version).toBe(4);
      expect(loaded.save.game.inventory).toEqual([]);
      expect(loaded.save.game.nextItemId).toBe(1);
      expect(loaded.save.game.equipment).toEqual({});
      expect(loaded.save.game.materials).toEqual({ scrap: 0, arcaneDust: 0, primalCore: 0 });
    }
  });

  it("migrates version 2 saves by adding equipment and salvage materials", () => {
    const storage=new MemoryStorage();
    const legacyGame=createInitialGameState(42) as unknown as Record<string,unknown>;
    delete legacyGame.equipment; delete legacyGame.materials;
    storage.seed(GAME_SAVE_STORAGE_KEY,JSON.stringify({version:2,savedAt:456,game:legacyGame}));
    const loaded=new LocalStorageGameSaveRepository(storage).load();
    expect(loaded.kind).toBe("loaded");
    if(loaded.kind==="loaded"){expect(loaded.save.version).toBe(4);expect(loaded.save.game.equipment).toEqual({});expect(loaded.save.game.materials.scrap).toBe(0);}
  });
  it("migrates version 3 saves by adding the initial exploration state", () => {
    const storage = new MemoryStorage();
    const legacyGame = createInitialGameState(42) as unknown as Record<string, unknown>;
    delete legacyGame.exploration;
    storage.seed(GAME_SAVE_STORAGE_KEY, JSON.stringify({ version: 3, savedAt: 789, game: legacyGame }));
    const loaded = new LocalStorageGameSaveRepository(storage).load();

    expect(loaded.kind).toBe("loaded");
    if (loaded.kind === "loaded") {
      expect(loaded.save.version).toBe(4);
      expect(loaded.save.game.world.unlockedZoneIds).toContain("wild-marches");
      expect(loaded.save.game.exploration).toEqual({
        areaId: "brumeterre",
        position: { x: 930, y: 665 },
        positions: { brumeterre: { x: 930, y: 665 }, "wild-marches": { x: 120, y: 610 } }
      });
    }
  });

  it("rejects exploration positions outside the authored map bounds", () => {
    const storage = new MemoryStorage();
    const game = createInitialGameState(42);
    const invalidGames = [
      { ...game, exploration: { ...game.exploration, position: { x: -1, y: 100 } } },
      { ...game, exploration: { ...game.exploration, position: { x: 100, y: 1_217 } } },
      { ...game, exploration: { ...game.exploration, positions: { ...game.exploration.positions, "wild-marches": { x: 1_825, y: 100 } } } }
    ];

    for (const invalidGame of invalidGames) {
      storage.seed(GAME_SAVE_STORAGE_KEY, JSON.stringify({ version: 4, savedAt: 100, game: invalidGame }));
      expect(new LocalStorageGameSaveRepository(storage).load().kind).toBe("invalid");
    }
  });

  it("rejects malformed JSON and unsupported versions without overwriting them", () => {
    const storage = new MemoryStorage();
    storage.seed(GAME_SAVE_STORAGE_KEY, "{broken");
    const repository = new LocalStorageGameSaveRepository(storage);

    expect(repository.load().kind).toBe("invalid");
    expect(storage.getItem(GAME_SAVE_STORAGE_KEY)).toBe("{broken");

    storage.seed(GAME_SAVE_STORAGE_KEY, JSON.stringify({ version: 99 }));
    expect(repository.load()).toEqual({
      kind: "invalid",
      reason: "Cette version de sauvegarde n'est pas prise en charge."
    });
  });

  it("rejects duplicate items, mismatched equipment slots and reused item identifiers", () => {
    const storage = new MemoryStorage();
    const game = createInitialGameState(42);
    const item = { id: "item-1", name: "Arme", slot: "mainHand", rarity: "rare", itemLevel: 1, attackBonus: { mantissa: 1, exponent: 0 }, healthBonus: { mantissa: 1, exponent: 0 } };
    const invalidGames = [
      { ...game, inventory: [item, item], nextItemId: 2 },
      { ...game, inventory: [item], nextItemId: 2, equipment: { chest: "item-1" }, materials: { scrap: 0, arcaneDust: 0, primalCore: 0 } },
      { ...game, inventory: [item], nextItemId: 1, equipment: { mainHand: "item-1" }, materials: { scrap: 0, arcaneDust: 0, primalCore: 0 } }
    ];
    for (const invalidGame of invalidGames) {
      storage.seed(GAME_SAVE_STORAGE_KEY, JSON.stringify({ version: 3, savedAt: 100, game: invalidGame }));
      expect(new LocalStorageGameSaveRepository(storage).load().kind).toBe("invalid");
    }
  });

  it("rejects a version 2 save whose next item identifier would overwrite existing loot", () => {
    const storage = new MemoryStorage();
    const game = { ...createInitialGameState(42), inventory: [
      { id: "item-4", name: "Arme", slot: "mainHand", rarity: "rare", itemLevel: 1, attackBonus: { mantissa: 1, exponent: 0 }, healthBonus: { mantissa: 1, exponent: 0 } }
    ], nextItemId: 4 };
    delete (game as Partial<typeof game>).equipment;
    delete (game as Partial<typeof game>).materials;
    storage.seed(GAME_SAVE_STORAGE_KEY, JSON.stringify({ version: 2, savedAt: 100, game }));
    expect(new LocalStorageGameSaveRepository(storage).load().kind).toBe("invalid");
  });

  it("rejects negative save timestamps", () => {
    const storage = new MemoryStorage();
    storage.seed(GAME_SAVE_STORAGE_KEY, JSON.stringify({ version: 3, savedAt: -1, game: createInitialGameState(42) }));
    expect(new LocalStorageGameSaveRepository(storage).load().kind).toBe("invalid");
  });

  it("rejects a save with an invalid game state", () => {
    const storage = new MemoryStorage();
    storage.seed(GAME_SAVE_STORAGE_KEY, JSON.stringify({
      version: 1,
      savedAt: 100,
      game: { character: {}, world: {}, combat: {} }
    }));

    expect(new LocalStorageGameSaveRepository(storage).load().kind).toBe("invalid");
  });
});

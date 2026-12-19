import { describe, expect, it } from "vitest";
import { createInitialGameState } from "../game/game";
import { resolveExplorationInteraction } from "./interactions";

describe("resolveExplorationInteraction", () => {
  it("starts a combat when the player interacts with the Marches gate", () => {
    const result = resolveExplorationInteraction(createInitialGameState(42), {
      id: "marches-gate",
      title: "Porte des Marches",
      detail: "La région sauvage commence ici."
    });

    expect(result.kind).toBe("encounter");
    if (result.kind !== "encounter") return;
    expect(result.battle.status).toBe("player-turn");
    expect(result.battle.enemies).toHaveLength(1);
    expect(result.message).toContain("rencontre commence");
  });

  it("requires the player to revive before starting an encounter", () => {
    const initial = createInitialGameState(42);
    const defeated = {
      ...initial,
      combat: { ...initial.combat, playerDefeated: true }
    };
    const result = resolveExplorationInteraction(defeated, {
      id: "marches-gate",
      title: "Porte des Marches",
      detail: "La région sauvage commence ici."
    });

    expect(result).toEqual({
      kind: "message",
      message: "Vous devez vous relever avant de reprendre l'exploration."
    });
  });

  it("keeps non-gameplay locations as descriptive interactions", () => {
    const result = resolveExplorationInteraction(createInitialGameState(42), {
      id: "mine",
      title: "Entrée de la mine",
      detail: "Une galerie ancienne descend sous la ville."
    });

    expect(result).toEqual({
      kind: "message",
      message: "Entrée de la mine — Une galerie ancienne descend sous la ville."
    });
  });

  it("returns a user-facing message when an encounter cannot start", () => {
    const initial = createInitialGameState(42);
    const defeatedEnemy = {
      ...initial,
      combat: { ...initial.combat, enemyDefeated: true }
    };
    const result = resolveExplorationInteraction(defeatedEnemy, {
      id: "marches-gate",
      title: "Porte des Marches",
      detail: "La région sauvage commence ici."
    });

    expect(result.kind).toBe("message");
    if (result.kind !== "message") return;
    expect(result.message).toContain("rewards");
  });
});

import { startTurnBasedEncounter } from "../game/combat";
import type { GameState } from "../game/game";
import type { TurnBasedCombatState } from "../../domain/combat/turnBasedCombat";

export interface ExplorationInteraction {
  id: string;
  title: string;
  detail: string;
}

export type ExplorationInteractionResult =
  | { kind: "encounter"; battle: TurnBasedCombatState; message: string }
  | { kind: "message"; message: string };

/** Resolves a world interaction into an application outcome without depending on React or Phaser. */
export function resolveExplorationInteraction(
  game: GameState,
  interaction: ExplorationInteraction
): ExplorationInteractionResult {
  if (interaction.id !== "marches-gate") {
    return { kind: "message", message: `${interaction.title} — ${interaction.detail}` };
  }

  if (game.combat.playerDefeated) {
    return {
      kind: "message",
      message: "Vous devez vous relever avant de reprendre l'exploration."
    };
  }

  try {
    const battle = startTurnBasedEncounter(game);
    return {
      kind: "encounter",
      battle,
      message: `Une rencontre commence : ${battle.enemies[0]?.name ?? "créature inconnue"}.`
    };
  } catch (error) {
    return {
      kind: "message",
      message: error instanceof Error ? error.message : "Impossible de démarrer la rencontre."
    };
  }
}

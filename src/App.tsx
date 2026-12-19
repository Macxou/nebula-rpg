import { useCallback, useEffect, useRef, useState } from "react";
import { GameViewport, type ExplorationInteraction, type WorldPosition } from "./components/GameViewport";
import { useGameSession } from "./hooks/useGameSession";
import { formatBigValue, toNumber } from "./domain/shared/bigValue";
import { rarityLabel, type LootItem, type EquipmentSlot } from "./domain/equipment/loot";
import {
  resolveGameTurn,
  startTurnBasedEncounter,
  type GameCombatAction,
  type GameState,
  transitionGameExplorationArea,
  updateGameExplorationPosition
} from "./application/game/game";
import type {
  TurnBasedCombatEvent,
  TurnBasedCombatState
} from "./domain/combat/turnBasedCombat";
import { enemyCatalog, getCurrentEnemy, getZone } from "./domain/world/world";

type Page = "exploration" | "inventory";

function equipmentSlotLabel(slot: EquipmentSlot): string {
  const labels: Record<EquipmentSlot, string> = {
    mainHand: "Main principale",
    offHand: "Main secondaire",
    head: "Tête",
    chest: "Torse",
    gloves: "Gants",
    legs: "Jambières",
    boots: "Bottes",
    amulet: "Amulette",
    ring1: "Anneau 1",
    ring2: "Anneau 2",
    artifact: "Artefact",
    relic: "Relique"
  };
  return labels[slot];
}

function describeCombatEvent(event: TurnBasedCombatEvent): string {
  const damage = formatBigValue(event.damage);
  const enemyName = (id: string) => enemyCatalog.find((candidate) => candidate.id === id)?.name ?? id;
  switch (event.type) {
    case "player-attacked": return `Vous infligez ${damage} dégâts à ${enemyName(event.targetId)}.`;
    case "summon-attacked": return `Flammèche inflige ${damage} dégâts à ${enemyName(event.targetId)}.`;
    case "player-defended": return "Vous adoptez une posture défensive.";
    case "enemy-attacked": return `${enemyName(event.sourceId)} vous inflige ${damage} dégâts.`;
    case "victory": return "La rencontre est remportée.";
    case "defeat": return "Vous êtes vaincu. Votre progression est conservée.";
  }
}

function eventTimeLabel(round: number): string {
  return `TOUR ${round}`;
}

export default function App() {
  const { game, updateGame, updateGameTransient, revive, equip, unequip, dismantle, saveStatus, saveMessage, ready } = useGameSession();
  const [activePage, setActivePage] = useState<Page>("exploration");
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneError, setSceneError] = useState(false);
  const [battle, setBattle] = useState<TurnBasedCombatState | null>(null);
  const [selectedTargetId, setSelectedTargetId] = useState("");
  const [combatEvents, setCombatEvents] = useState<TurnBasedCombatEvent[]>([]);
  const [message, setMessage] = useState("Explorez Brumeterre, puis franchissez la Porte des Marches pour découvrir la région sauvage.");
  const gameRef = useRef<GameState>(game);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  const handleSceneReady = useCallback(() => {
    setSceneError(false);
    setSceneReady(true);
  }, []);

  const handlePositionChange = useCallback((position: WorldPosition) => {
    updateGameTransient((current) => updateGameExplorationPosition(current, position));
  }, [updateGameTransient]);

  const handleSceneError = useCallback(() => {
    setSceneError(true);
    setSceneReady(false);
  }, []);

  const handleInteraction = useCallback((interaction: ExplorationInteraction) => {
    const current = gameRef.current;
    if (interaction.id === "marches-gate") {
      updateGame((state) => transitionGameExplorationArea(state, "wild-marches"));
      setSceneReady(false);
      setMessage("Vous quittez Brumeterre et entrez dans les Marches sauvages.");
      return;
    }
    if (interaction.id === "return-gate") {
      updateGame((state) => transitionGameExplorationArea(state, "brumeterre"));
      setSceneReady(false);
      setMessage("Vous retrouvez le refuge de Brumeterre.");
      return;
    }
    if (interaction.id.startsWith("wild-encounter-")) {
      if (current.combat.playerDefeated) {
        setMessage("Vous devez vous relever avant de reprendre l'exploration.");
        return;
      }
      try {
        const encounter = startTurnBasedEncounter(current);
        setBattle(encounter);
        setSceneReady(false);
        setSelectedTargetId(encounter.enemies[0]?.id ?? "");
        setCombatEvents([]);
        setMessage(`Une rencontre commence : ${encounter.enemies[0]?.name ?? "créature inconnue"}.`);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Impossible de démarrer la rencontre.");
      }
      return;
    }
    setMessage(`${interaction.title} — ${interaction.detail}`);
  }, [updateGame]);

  const resolveAction = useCallback((action: GameCombatAction) => {
    if (!battle || battle.status !== "player-turn") return;
    const result = resolveGameTurn(gameRef.current, battle, action);
    gameRef.current = result.game;
    updateGame(() => result.game);
    setCombatEvents((current) => [...result.events, ...current].slice(0, 12));
    setBattle(result.battle);

    if (result.outcome === "victory") {
      setMessage("Victoire. Expérience, crédits et butin ont été ajoutés à votre sauvegarde.");
    } else if (result.outcome === "defeat") {
      setMessage("Vous avez été vaincu. Aucun objet ni aucune progression permanente n'est perdu.");
    }
  }, [battle, updateGame]);

  const handleRevive = useCallback(() => {
    gameRef.current = revive();
    setBattle(null);
    setCombatEvents([]);
    setMessage("Vous avez repris des forces. La rencontre peut être recommencée.");
  }, [revive]);

  const enemy = getCurrentEnemy(game.world);
  const zone = getZone(game.world.activeZoneId);
  const playerHealthPercent = Math.max(0, Math.min(100,
    (toNumber(game.combat.playerHp) / Math.max(1, toNumber(game.combat.playerMaxHp))) * 100
  ));

  return (
    <main className="game-shell exploration-shell alpha-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="NÉBULA, accueil">
          <span className="brand-mark">N</span><span>NÉBULA</span>
        </a>
        <div className="topbar-meta"><span className="online-indicator" /><span>AVENTURE · {game.exploration.areaId === "brumeterre" ? "BRUMETERRE" : "MARCHES SAUVAGES"}</span></div>
        <div className="resource-pill" aria-label={`Crédits : ${formatBigValue(game.credits)}`}>
          <span className="resource-gem">◆</span><strong>{formatBigValue(game.credits)}</strong><span>CRÉDITS</span>
        </div>
      </header>

      {saveMessage && <div className="save-warning" role="alert">{saveMessage} La sauvegarde existante n'est pas écrasée automatiquement.</div>}
      <div className="alpha-layout">
        <aside className="alpha-nav" aria-label="Navigation principale">
          <button className={activePage === "exploration" ? "nav-item active" : "nav-item"} type="button" aria-current={activePage === "exploration" ? "page" : undefined} onClick={() => { setSceneReady(false); setActivePage("exploration"); }}>
            <span className="nav-icon">⌂</span><span>Exploration</span>
          </button>
          <button className={activePage === "inventory" ? "nav-item active" : "nav-item"} type="button" aria-current={activePage === "inventory" ? "page" : undefined} onClick={() => { setSceneReady(false); setActivePage("inventory"); }} disabled={!ready || !!battle}>
            <span className="nav-icon">◇</span><span>Inventaire · {game.inventory.length}</span>
          </button>
        </aside>

        <section className="alpha-main" aria-labelledby="world-title">
          {activePage === "exploration" ? (
            <>
              <div className="exploration-heading">
                <div>
                  <p className="eyebrow">NÉBULA · PREMIÈRE RÉGION</p>
                  <h1 id="world-title">{game.exploration.areaId === "brumeterre" ? "Le village de Brumeterre" : "Les Marches sauvages"}</h1>
                  <p>{game.exploration.areaId === "brumeterre" ? "Un refuge à la lisière des terres sauvages." : "Une région ancienne, envahie par les hautes herbes et les vestiges."}</p>
                </div>
                <span className={sceneError ? "scene-status error" : sceneReady ? "scene-status ready" : "scene-status"}>
                  <i />{sceneError ? "ÉCHEC DU CHARGEMENT" : sceneReady ? "MONDE CHARGÉ" : "CHARGEMENT DU MONDE"}
                </span>
              </div>

              {!ready ? (
                <div className="exploration-loading" role="status">Restauration de la sauvegarde locale…</div>
              ) : battle ? (
                <section className="turn-combat" aria-label="Combat au tour par tour">
                  <div className="turn-combat-header">
                    <div><p className="eyebrow">RENCONTRE · TOUR {battle.round}</p><h2>{battle.status === "defeat" ? "Défaite" : "Combat"}</h2></div>
                    <span className="combat-status">{battle.status === "player-turn" ? "À VOUS DE JOUER" : battle.status.toLocaleUpperCase("fr-FR")}</span>
                  </div>
                  <div className="combat-units">
                    <article className="combat-unit player-unit">
                      <span className="unit-role">VOYAGEUR</span><h3>Arcaniste</h3>
                      <div className="unit-health"><span style={{ width: `${Math.max(0, Math.min(100, toNumber(battle.player.health) / Math.max(1, toNumber(battle.player.maxHealth)) * 100))}%` }} /></div>
                      <p>PV {formatBigValue(battle.player.health)} / {formatBigValue(battle.player.maxHealth)}</p>
                      <strong>Puissance {formatBigValue(battle.player.attackDamage)}</strong>
                    </article>
                    <article className="combat-unit summon-unit">
                      <span className="unit-role">INVOCATION · AUTOMATIQUE</span><img className="summon-portrait" src="/assets/summons/ember-wisp.svg" alt="" /><h3>Flammèche</h3>
                      <p>Attaque la cible sélectionnée après votre action.</p>
                      <strong>Puissance {formatBigValue(battle.summons[0]?.attackDamage ?? game.combat.playerDamage)}</strong>
                    </article>
                  </div>
                  <div className="enemy-targets">
                    <h3>Cibles ennemies</h3>
                    <div className="enemy-target-list">
                      {battle.enemies.map((target) => {
                        const healthPercent = Math.max(0, Math.min(100, toNumber(target.health) / Math.max(1, toNumber(target.maxHealth)) * 100));
                        return (
                          <button key={target.id} className={selectedTargetId === target.id ? "enemy-target selected" : "enemy-target"} type="button" disabled={toNumber(target.health) <= 0 || battle.status !== "player-turn"} onClick={() => setSelectedTargetId(target.id)}>
                            {target.id === "sanctuary-scout" ? <img className="enemy-portrait" src="/assets/enemies/astral-scout.svg" alt="" /> : <span className="enemy-sigil">✧</span>}<strong>{target.name}</strong><span>{formatBigValue(target.health)} / {formatBigValue(target.maxHealth)} PV</span>
                            <i><span style={{ width: `${healthPercent}%` }} /></i>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {battle.status === "player-turn" ? (
                    <div className="turn-actions">
                      <button type="button" className="primary-action" disabled={!selectedTargetId} onClick={() => resolveAction({ type: "attack", targetId: selectedTargetId })}>Attaquer</button>
                      <button type="button" className="secondary-action" onClick={() => resolveAction({ type: "defend" })}>Défendre</button>
                    </div>
                  ) : (
                    <div className="defeat-actions">
                      <p>Votre progression est conservée. Reprenez des forces pour recommencer.</p>
                      <button type="button" className="primary-action" onClick={handleRevive}>Se relever</button>
                    </div>
                  )}
                </section>
              ) : (
                <div className="exploration-frame">
                  <GameViewport key={game.exploration.areaId} areaId={game.exploration.areaId} onReady={handleSceneReady} onError={handleSceneError} onInteract={handleInteraction} initialPosition={game.exploration.position} onPositionChange={handlePositionChange} />
                  {sceneError && (
                    <div className="scene-error" role="alert">
                      <strong>Le monde n'a pas pu être chargé.</strong>
                      <span>Vérifiez votre connexion puis rechargez la page.</span>
                      <a href="/">Recharger NÉBULA</a>
                    </div>
                  )}
                  <div className="world-legend">
                    <span><i className="legend-player" /> Vous</span>
                    <span><i className="legend-place" /> Lieux interactifs</span>
                    <span><i className="legend-path" /> Chemins</span>
                  </div>
                </div>
              )}

              {!battle && game.combat.playerDefeated && (
                <div className="defeat-actions" role="status">
                  <p>Vous avez été vaincu. Votre progression est conservée.</p>
                  <button type="button" className="primary-action" onClick={handleRevive}>Se relever</button>
                </div>
              )}
              <div className="exploration-message" role="status">{message}</div>
              <div className="exploration-help">
                <div><strong>PC</strong><span>WASD / flèches pour marcher · clic pour définir une destination · E pour interagir</span></div>
                <div><strong>iPhone</strong><span>Joystick tactile en bas à gauche · touchez un lieu proche pour interagir</span></div>
              </div>
            </>
          ) : (
            <section className="inventory-page">
              <div className="page-heading">
                <div><p className="eyebrow">ÉQUIPEMENT · BUTIN</p><h1 id="world-title">Inventaire</h1><p className="zone-subtitle">{game.inventory.length} objet(s) collecté(s). Les objets sont conservés dans la sauvegarde locale.</p></div>
              </div>
              <section className="equipment-summary" aria-label="Équipement actif">
                <h2>Équipement actif</h2>
                <div className="equipment-list">
                  {Object.entries(game.equipment).map(([slot, itemId]) => {
                    const item = game.inventory.find(candidate => candidate.id === itemId);
                    if (!item) return null;
                    return <div key={slot}><span>{equipmentSlotLabel(slot as EquipmentSlot)} · {item.name}</span><button type="button" onClick={() => unequip(slot as EquipmentSlot)}>Retirer</button></div>;
                  })}
                </div>
                {Object.keys(game.equipment).length === 0 && <p>Aucun équipement actif.</p>}
                <p>Matériaux : ferraille {game.materials.scrap} · poussière arcanique {game.materials.arcaneDust} · noyau primal {game.materials.primalCore}</p>
              </section>
              {game.inventory.length === 0 ? (
                <div className="inventory-empty">Aucun objet pour le moment. Affrontez les créatures des Marches pour obtenir du butin.</div>
              ) : (
                <div className="inventory-grid">
                  {[...game.inventory].reverse().map((item: LootItem) => (
                    <article className={"loot-card rarity-" + item.rarity} key={item.id}>
                      <div className="loot-card-top"><span>{rarityLabel(item.rarity)}</span><span>NIV. {item.itemLevel}</span></div>
                      <h2>{item.name}</h2>
                      <p>Puissance +{formatBigValue(item.attackBonus)} · Vitalité +{formatBigValue(item.healthBonus)}</p>
                      <small>{equipmentSlotLabel(item.slot)}</small>
                      <div className="loot-actions">
                        {game.equipment[item.slot] === item.id ? <span>Équipé</span> : <button type="button" onClick={() => equip(item.id)}>Équiper</button>}
                        <button type="button" disabled={game.equipment[item.slot] === item.id} onClick={() => {
                          if (window.confirm("Démanteler cet objet ? Cette action est définitive.")) dismantle(item.id);
                        }}>Démanteler</button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
              <p className="inventory-feedback" role="status">{message}</p>
            </section>
          )}
        </section>

        <aside className="alpha-sidebar">
          <section className="character-card">
            <p className="panel-kicker">VOYAGEUR</p>
            <div className="portrait"><span>✦</span><div className="portrait-orbit" /></div>
            <h2>Arcaniste</h2>
            <p className="character-level">NIVEAU {game.character.level} · NOVICE</p>
            <div className="stat-row"><span>Vitalité</span><strong>{formatBigValue(game.combat.playerHp)} / {formatBigValue(game.combat.playerMaxHp)}</strong></div>
            <div className="stat-track"><span className="vitality" style={{ width: `${playerHealthPercent}%` }} /></div>
            <div className="stat-row"><span>Puissance</span><strong>{formatBigValue(game.combat.playerDamage)}</strong></div>
            <div className="stat-row"><span>Expérience</span><strong>{formatBigValue(game.character.experience)}</strong></div>
            <div className="stat-row"><span>Crédits</span><strong>{formatBigValue(game.credits)}</strong></div>
          </section>
          <section className="activity-card">
            <p className="panel-kicker">JOURNAL DE COMBAT</p>
            {combatEvents.length === 0 && <p className="empty-log">Aucune action récente.</p>}
            {combatEvents.map((event, index) => (
              <div className="log-entry" key={`${event.round}-${event.type}-${event.sourceId}-${index}`}>
                <span className="log-time">{eventTimeLabel(event.round)}</span><span>{describeCombatEvent(event)}</span>
              </div>
            ))}
          </section>
          <div className="build-tag"><span /> {ready ? saveStatus === "active" ? "SAUVEGARDE ACTIVE" : "SAUVEGARDE INDISPONIBLE" : "CHARGEMENT DE LA SAUVEGARDE"}</div>
          <p className="zone-indicator">{zone.name} · NIVEAU ENNEMI {enemy.level}</p>
        </aside>
      </div>
      <footer className="exploration-footer"><span>ALPHA JOUABLE · EXPLORATION + COMBAT + BUTIN</span><span>Progression locale · sauvegarde automatique</span></footer>
    </main>
  );
}

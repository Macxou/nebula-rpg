import { useCallback, useState } from "react";
import { GameViewport } from "./components/GameViewport";
import { useGameSession } from "./hooks/useGameSession";
import { formatBigValue, toNumber } from "./domain/shared/bigValue";

import { enemyCatalog, getCurrentEnemy, getZone } from "./domain/world/world";
import { rarityLabel, type LootItem } from "./domain/equipment/loot";

function eventDescription(type: string, enemyName: string, damage: string) {
  switch (type) {
    case "player-hit": return `Frappe arcanique : ${damage} dégâts.`;
    case "enemy-hit": return `${enemyName} vous inflige ${damage} dégâts.`;
    case "enemy-defeated": return `${enemyName} est vaincu.`;
    case "player-defeated": return "Vous êtes vaincu. Votre progression est conservée.";
    default: return "Événement de combat.";
  }
}

function equipmentSlotLabel(slot: string) {
  const labels: Record<string, string> = {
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
  return labels[slot] ?? slot;
}

function eventTime(atMs: number) {
  const seconds = Math.floor(atMs / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export default function App() {
  const { game, recentEvents, revive, equip, unequip, dismantle, saveStatus } = useGameSession();
  const [sceneReady, setSceneReady] = useState(false);
  const [activePage, setActivePage] = useState<"sanctuary" | "inventory">("sanctuary");
  const handleSceneReady = useCallback(() => setSceneReady(true), []);

  const enemy = getCurrentEnemy(game.world);
  const zone = getZone(game.world.activeZoneId);
  const playerAttack = game.combat.playerDamage;
  const enemyHealth = toNumber(game.combat.enemyHp);
  const enemyMaxHealth = toNumber(game.combat.enemyMaxHp);
  const playerHealth = formatBigValue(game.combat.playerHp);
  const playerMaxHealth = formatBigValue(game.combat.playerMaxHp);
  const healthPercent = enemyMaxHealth > 0 ? Math.max(0, Math.min(100, (enemyHealth / enemyMaxHealth) * 100)) : 0;
  const playerDefeated = game.combat.playerDefeated;

  return (
    <main className="game-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="NÉBULA, accueil">
          <span className="brand-mark">N</span>
          <span>NÉBULA</span>
        </a>
        <div className="topbar-meta">
          <span className="online-indicator" />
          <span>COMBAT AUTOMATIQUE</span>
        </div>
        <div className="resource-pill" aria-label={`Crédits : ${formatBigValue(game.credits)}`}>
          <span className="resource-gem">◆</span>
          <strong>{formatBigValue(game.credits)}</strong>
          <span>CRÉDITS</span>
        </div>
      </header>

      <div className="game-layout">
        <aside className="side-nav" aria-label="Navigation principale">
          <button className={activePage === "sanctuary" ? "nav-item active" : "nav-item"} type="button" aria-current={activePage === "sanctuary" ? "page" : undefined} onClick={() => setActivePage("sanctuary")}>
            <span className="nav-icon">⌂</span><span>Sanctuaire</span>
          </button>
          <button className={activePage === "inventory" ? "nav-item active" : "nav-item"} type="button" aria-current={activePage === "inventory" ? "page" : undefined} onClick={() => setActivePage("inventory")}>
            <span className="nav-icon">◇</span><span>Inventaire · {game.inventory.length}</span>
          </button>
          <button className="nav-item" type="button" disabled>
            <span className="nav-icon">✧</span><span>Atelier</span>
          </button>
        </aside>

        <section className="main-content" aria-labelledby="zone-title">
          {activePage === "inventory" ? (
            <section className="inventory-page">
              <div className="page-heading">
                <div><p className="eyebrow">ÉQUIPEMENT · BUTIN</p><h1 id="zone-title">Inventaire</h1><p className="zone-subtitle">{game.inventory.length} objet(s) collecté(s). Les objets sont conservés dans la sauvegarde locale.</p></div>
              </div>
              <section className="equipment-summary" aria-label="Équipement actif">
                <h2>Équipement actif</h2>
                <div>{Object.entries(game.equipment).map(([slot,itemId])=>{const item=game.inventory.find(candidate=>candidate.id===itemId);if(!item)return null;return <div key={slot}>{equipmentSlotLabel(slot)} · {item.name} <button type="button" onClick={()=>unequip(slot as keyof typeof game.equipment)}>Retirer</button></div>;})}</div>
                {Object.keys(game.equipment).length===0&&<p>Aucun équipement actif.</p>}
                <p>Matériaux : ferraille {game.materials.scrap} · poussière arcanique {game.materials.arcaneDust} · noyau primal {game.materials.primalCore}</p>
              </section>
              {game.inventory.length === 0 ? <div className="inventory-empty">Aucun objet pour le moment. Vainquez des créatures pour obtenir du butin.</div> : (
                <div className="inventory-grid">{[...game.inventory].reverse().map((item: LootItem) => (
                  <article className={"loot-card rarity-" + item.rarity} key={item.id}>
                    <div className="loot-card-top"><span>{rarityLabel(item.rarity)}</span><span>NIV. {item.itemLevel}</span></div>
                    <h2>{item.name}</h2><p>Puissance +{formatBigValue(item.attackBonus)} · Vitalité +{formatBigValue(item.healthBonus)}</p>
                    <small>{equipmentSlotLabel(item.slot)}</small><div className="loot-actions">{game.equipment[item.slot]===item.id?<span>Équipé</span>:<button type="button" onClick={()=>equip(item.id)}>Équiper</button>}<button type="button" disabled={game.equipment[item.slot]===item.id} onClick={()=>{if(window.confirm("Démanteler cet objet ? Cette action est définitive."))dismantle(item.id);}}>Démanteler</button></div>
                  </article>
                ))}</div>
              )}
            </section>
          ) : (<>
          <div className="page-heading">
            <div>
              <p className="eyebrow">RÉGION · FRONTIÈRE OUBLIÉE</p>
              <h1 id="zone-title">{zone.name}</h1>
              <p className="zone-subtitle">{zone.description}</p>
            </div>
            <div className="tier-badge"><span>MONDE</span><strong>{game.world.worldTier}</strong><small>PALIER</small></div>
          </div>

          <section className="battle-card" aria-label="Combat en cours">
            <div className="battle-topline">
              <span><i className="live-dot" /> RENCONTRE {playerDefeated ? "INTERROMPUE" : "AUTOMATIQUE"}</span>
              <span>ENNEMIS VAINCUS · {game.totalEnemiesDefeated}</span>
            </div>
            <GameViewport onReady={handleSceneReady} />
            <div className="scene-caption">
              <span className={sceneReady ? "scene-status ready" : "scene-status"}>
                <i /> {sceneReady ? "SCÈNE CHARGÉE" : "CHARGEMENT DE LA SCÈNE"}
              </span>
              <span>{zone.name.toLocaleUpperCase("fr-FR")} · NIVEAU {enemy.level}</span>
            </div>
            <div className="enemy-panel">
              <div className="enemy-heading">
                <div>
                  <span className="enemy-type">CRÉATURE · {enemy.rarity.toLocaleUpperCase("fr-FR")}</span>
                  <h2>{enemy.name}</h2>
                </div>
                <span className="enemy-level">NIV. {enemy.level}</span>
              </div>
              <div className="health-track" role="progressbar" aria-label="Points de vie de l'ennemi" aria-valuenow={Math.round(enemyHealth)} aria-valuemin={0} aria-valuemax={Math.round(enemyMaxHealth)}>
                <span style={{ width: `${healthPercent}%` }} />
              </div>
              <div className="health-label"><span>VITALITÉ</span><strong>{formatBigValue(game.combat.enemyHp)} / {formatBigValue(game.combat.enemyMaxHp)}</strong></div>
            </div>
          </section>

          <div className="combat-actions">
            {playerDefeated ? (
              <div className="victory-panel" role="status">
                <span className="victory-icon">✦</span>
                <div><strong>Personnage vaincu</strong><span>La progression acquise est conservée.</span></div>
                <button className="secondary-button" type="button" onClick={revive}>Reprendre</button>
              </div>
            ) : (
              <>
                <div className="action-copy">
                  <span className="action-label">SYSTÈME ACTIF</span>
                  <strong>Combat automatique</strong>
                  <span>Le moteur simule les attaques et les récompenses.</span>
                </div>
                <div className="combat-auto-indicator"><i /> EN COURS</div>
              </>
            )}
          </div>
          </>)}
        </section>

        <aside className="right-panel">
          <section className="character-card">
            <p className="panel-kicker">VOYAGEUR</p>
            <div className="portrait"><span>✦</span><div className="portrait-orbit" /></div>
            <h2>{game.character.activeClassId === "arcanist" ? "Arcaniste" : game.character.activeClassId}</h2>
            <p className="character-level">NIVEAU {game.character.level} · NOVICE</p>
            <div className="stat-row"><span>Vitalité</span><strong>{playerHealth} / {playerMaxHealth}</strong></div>
            <div className="stat-track"><span className="vitality" style={{ width: `${Math.max(0, Math.min(100, (toNumber(game.combat.playerHp) / Math.max(1, toNumber(game.combat.playerMaxHp))) * 100))}%` }} /></div>
            <div className="stat-row"><span>Puissance</span><strong>{formatBigValue(playerAttack)}</strong></div>
            <div className="stat-row"><span>Expérience</span><strong>{formatBigValue(game.character.experience)}</strong></div>
            <div className="stat-row"><span>Crédits</span><strong>{formatBigValue(game.credits)}</strong></div>
          </section>
          <section className="activity-card">
            <p className="panel-kicker">JOURNAL DE COMBAT</p>
            {recentEvents.length === 0 && <p className="empty-log">Le combat automatique va commencer.</p>}
            {recentEvents.map((event, index) => {
              const eventEnemy = enemyCatalog.find((item) => item.id === event.enemyId);
              const name = eventEnemy?.name ?? event.enemyId;
              return (
                <div className={event.type === "enemy-defeated" ? "log-entry reward-entry" : "log-entry"} key={`${event.enemyId}-${event.type}-${event.atMs}-${index}`}>
                  <span className="log-time">{eventTime(event.atMs)}</span>
                  <span>{eventDescription(event.type, name, formatBigValue(event.damage))}</span>
                </div>
              );
            })}
          </section>
          <div className="build-tag"><span /> BUILD 0.3 · {saveStatus === "loading" ? "CHARGEMENT" : saveStatus === "active" ? "SAUVEGARDE ACTIVE" : "SAUVEGARDE INDISPONIBLE"}</div>
        </aside>
      </div>
    </main>
  );
}

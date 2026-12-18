import { useCallback, useState } from "react";
import { GameViewport } from "./components/GameViewport";
import { attack, createEncounter } from "./game/combat";
import type { EncounterState } from "./game/combat";

export default function App({ seed = 1 }: { seed?: number }) {
  const [encounter, setEncounter] = useState<EncounterState>(createEncounter);
  const [sceneReady, setSceneReady] = useState(false);

  const handleSceneReady = useCallback(() => setSceneReady(true), []);
  const handleAttack = () => setEncounter((current) => attack(current));
  const handleRestart = () => setEncounter(createEncounter);
  const healthPercent = (encounter.enemyHealth / encounter.enemyMaxHealth) * 100;

  return (
    <main className="game-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="NÉBULA, accueil">
          <span className="brand-mark">N</span>
          <span>NÉBULA</span>
        </a>
        <div className="topbar-meta">
          <span className="online-indicator" />
          <span>PROTOTYPE JOUABLE</span>
        </div>
        <div className="resource-pill" aria-label={`Essence : ${encounter.essence}`}>
          <span className="resource-gem">◆</span>
          <strong>{encounter.essence}</strong>
          <span>ESSENCE</span>
        </div>
      </header>

      <div className="game-layout">
        <aside className="side-nav" aria-label="Navigation principale">
          <button className="nav-item active" type="button" aria-current="page">
            <span className="nav-icon">⌂</span><span>Sanctuaire</span>
          </button>
          <button className="nav-item" type="button" disabled>
            <span className="nav-icon">♙</span><span>Personnage</span>
          </button>
          <button className="nav-item" type="button" disabled>
            <span className="nav-icon">◇</span><span>Inventaire</span>
          </button>
          <button className="nav-item" type="button" disabled>
            <span className="nav-icon">✧</span><span>Atelier</span>
          </button>
        </aside>

        <section className="main-content" aria-labelledby="zone-title">
          <div className="page-heading">
            <div>
              <p className="eyebrow">RÉGION · FRONTIÈRE OUBLIÉE</p>
              <h1 id="zone-title">Le sanctuaire englouti</h1>
              <p className="zone-subtitle">Les pierres murmurent encore sous la brume.</p>
            </div>
            <div className="tier-badge"><span>ZONE</span><strong>I</strong><small>PALIER 01</small></div>
          </div>

          <section className="battle-card" aria-label="Combat en cours">
            <div className="battle-topline">
              <span><i className="live-dot" /> RENCONTRE {encounter.defeated ? "TERMINÉE" : "EN COURS"}</span>
              <span>MENACE · {encounter.defeated ? "ÉLIMINÉE" : "FAIBLE"}</span>
            </div>
            <GameViewport onReady={handleSceneReady} />
            <div className="scene-caption">
              <span className={sceneReady ? "scene-status ready" : "scene-status"}>
                <i /> {sceneReady ? "SCÈNE CHARGÉE" : "CHARGEMENT DE LA SCÈNE"}
              </span>
              <span>SANCTUAIRE · NIVEAU 1</span>
            </div>
            <div className="enemy-panel">
              <div className="enemy-heading">
                <div>
                  <span className="enemy-type">CRÉATURE · ABERRATION</span>
                  <h2>{encounter.defeated ? "Sentinelle dissipée" : "Sentinelle de brume"}</h2>
                </div>
                <span className="enemy-level">NIV. 1</span>
              </div>
              <div className="health-track" role="progressbar" aria-label="Points de vie de la sentinelle" aria-valuenow={encounter.enemyHealth} aria-valuemin={0} aria-valuemax={encounter.enemyMaxHealth}>
                <span style={{ width: `${healthPercent}%` }} />
              </div>
              <div className="health-label"><span>VITALITÉ</span><strong>{encounter.enemyHealth} / {encounter.enemyMaxHealth}</strong></div>
            </div>
          </section>

          <div className="combat-actions">
            {encounter.defeated ? (
              <div className="victory-panel" role="status">
                <span className="victory-icon">✦</span>
                <div><strong>Victoire</strong><span>+12 essences récupérées</span></div>
                <button className="secondary-button" type="button" onClick={handleRestart}>Nouvelle rencontre</button>
              </div>
            ) : (
              <>
                <div className="action-copy">
                  <span className="action-label">ACTION DISPONIBLE</span>
                  <strong>Frappe arcanique</strong>
                  <span>Inflige 18 dégâts · Automatique désactivé</span>
                </div>
                <button className="attack-button" type="button" onClick={handleAttack}>
                  <span>✧</span> Attaquer <kbd>18 DMG</kbd>
                </button>
              </>
            )}
          </div>
        </section>

        <aside className="right-panel">
          <section className="character-card">
            <p className="panel-kicker">VOYAGEUR</p>
            <div className="portrait"><span>✦</span><div className="portrait-orbit" /></div>
            <h2>Éclaireur astral</h2>
            <p className="character-level">NIVEAU 1 · NOVICE</p>
            <div className="stat-row"><span>Vitalité</span><strong>120 / 120</strong></div>
            <div className="stat-track"><span className="vitality" /></div>
            <div className="stat-row"><span>Puissance</span><strong>18</strong></div>
            <div className="stat-row"><span>Défense</span><strong>8</strong></div>
          </section>
          <section className="activity-card">
            <p className="panel-kicker">JOURNAL DE COMBAT</p>
            <div className="log-entry"><span className="log-time">00:01</span><span>Vous entrez dans le sanctuaire.</span></div>
            {encounter.attacks > 0 && <div className="log-entry"><span className="log-time">00:02</span><span>Frappe arcanique : <b>18 dégâts</b>.</span></div>}
            {encounter.defeated && <div className="log-entry reward-entry"><span className="log-time">00:03</span><span>Sentinelle vaincue. <b>+12 essence</b>.</span></div>}
            {encounter.attacks === 0 && <p className="empty-log">Le combat apparaîtra ici.</p>}
          </section>
          <div className="build-tag"><span /> BUILD 0.1 · COMBAT TEST</div>
        </aside>
      </div>
    </main>
  );
}

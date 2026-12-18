import { useCallback, useState } from "react";
import { GameViewport } from "./components/GameViewport";

export default function App() {
  const [sceneReady, setSceneReady] = useState(false);
  const handleSceneReady = useCallback(() => setSceneReady(true), []);

  return (
    <main className="game-shell exploration-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="NÉBULA, accueil">
          <span className="brand-mark">N</span><span>NÉBULA</span>
        </a>
        <div className="topbar-meta"><span className="online-indicator" /><span>EXPLORATION</span></div>
        <div className="resource-pill"><span className="resource-gem">✦</span><strong>BRUMETERRE</strong><span>VILLAGE</span></div>
      </header>

      <section className="exploration-page" aria-labelledby="world-title">
        <div className="exploration-heading">
          <div>
            <p className="eyebrow">NÉBULA · PREMIÈRE RÉGION</p>
            <h1 id="world-title">Le village de Brumeterre</h1>
            <p>Un refuge à la lisière des Marches sauvages.</p>
          </div>
          <span className={sceneReady ? "scene-status ready" : "scene-status"}><i />{sceneReady ? "MONDE CHARGÉ" : "CHARGEMENT DU MONDE"}</span>
        </div>

        <div className="exploration-frame">
          <GameViewport onReady={handleSceneReady} />
          <div className="world-legend">
            <span><i className="legend-player" /> Vous</span>
            <span><i className="legend-place" /> Lieux interactifs</span>
            <span><i className="legend-path" /> Chemins</span>
          </div>
        </div>

        <div className="exploration-help">
          <div><strong>PC</strong><span>WASD / flèches pour marcher · clic pour définir une destination · E pour interagir</span></div>
          <div><strong>iPhone</strong><span>Joystick tactile en bas à gauche · touchez un lieu proche pour interagir</span></div>
        </div>
      </section>
      <footer className="exploration-footer"><span>PROTOTYPE D'EXPLORATION · V0.1</span><span>Progression et sauvegarde de position à intégrer dans la prochaine tranche.</span></footer>
    </main>
  );
}

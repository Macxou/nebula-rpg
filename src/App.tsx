import { useEffect, useRef, useState } from "react";
import { createArena } from "./rendering/arena";
import { advanceCombat, createCombatState, type CombatState } from "./domain/combat/combat";

export default function App() {
  const arenaHost = useRef<HTMLDivElement>(null);
  const [combat, setCombat] = useState<CombatState>(() => createCombatState());

  useEffect(() => {
    if (!arenaHost.current) return;
    const game = createArena(arenaHost.current);
    return () => game.destroy(true);
  }, []);

  useEffect(() => {
    let previous = performance.now();
    let accumulator = 0;
    let frame = 0;
    let active = true;
    const tick = (now: number) => {
      if (!active) return;
      accumulator += Math.min(now - previous, 250);
      previous = now;
      if (accumulator >= 50) {
        const elapsed = Math.floor(accumulator / 50) * 50;
        accumulator %= 50;
        setCombat(current => advanceCombat(current, elapsed).state);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, []);

  const hpPercent = Math.max(0, (combat.enemyHp / combat.enemyMaxHp) * 100);
  const playerPercent = Math.max(0, (combat.playerHp / combat.playerMaxHp) * 100);

  return (
    <main className="shell">
      <header className="topbar">
        <div><span className="eyebrow">CHRONIQUES DE L’ASTRE</span><h1>NÉBULA</h1></div>
        <div className="level"><span>NIVEAU</span><strong>12</strong></div>
      </header>
      <section className="hero-card">
        <div className="hero-copy"><span className="eyebrow">HÉROS · CLASSE ACTIVE</span><h2>Éclat astral</h2><p>Arcaniste · Destruction</p></div>
        <div className="orb"><span>✦</span></div>
        <div className="resource"><span>ÉNERGIE ASTRALE</span><strong>74 <small>/ 100</small></strong><div className="meter"><i style={{ width: "74%" }} /></div></div>
      </section>
      <section className="combat-card">
        <div className="section-heading"><div><span className="eyebrow">ZONE 01 · FAILLE</span><h2>Sanctuaire oublié</h2></div><span className="live"><i /> AUTO</span></div>
        <div className="arena" ref={arenaHost} />
        <div className="enemy-row"><div><span className="eyebrow">ENNEMI · ÉLITE</span><strong>{combat.defeated ? "Sentinelle vaincue" : "Sentinelle fracturée"}</strong></div><strong className="hp-number">{Math.ceil(combat.enemyHp)} <small>/ {combat.enemyMaxHp}</small></strong></div>
        <div className="meter enemy"><i style={{ width: hpPercent + "%" }} /></div>
        <div className="player-row"><span>PV du héros</span><strong>{Math.ceil(combat.playerHp)} / {combat.playerMaxHp}</strong></div>
        <div className="meter player"><i style={{ width: playerPercent + "%" }} /></div>
        <div className="combat-stats"><span><small>DÉGÂTS</small><strong>{combat.playerDamage}</strong></span><span><small>VITESSE</small><strong>{combat.attacksPerSecond.toFixed(2)} APS</strong></span><span><small>FRAPPES</small><strong>{combat.attackCount}</strong></span></div>
        {combat.defeated && <button className="next" onClick={() => setCombat(createCombatState())}>Nouvel affrontement <span>↗</span></button>}
      </section>
      <nav className="bottom-nav"><button className="selected"><b>✧</b>Combat</button><button><b>♙</b>Héros</button><button><b>◈</b>Butin</button><button><b>⌘</b>Monde</button></nav>
    </main>
  );
}
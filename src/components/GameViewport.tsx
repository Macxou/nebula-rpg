import { useEffect, useRef } from "react";

interface GameViewportProps {
  enemyId: string;
  enemyHealthPercent: number;
  enemyDefeated: boolean;
  onReady?: () => void;
}

interface EncounterViewState {
  enemyId: string;
  enemyHealthPercent: number;
  enemyDefeated: boolean;
}

export function GameViewport({ enemyId, enemyHealthPercent, enemyDefeated, onReady }: GameViewportProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<import("phaser").Game | null>(null);
  const encounterRef = useRef<EncounterViewState>({ enemyId, enemyHealthPercent, enemyDefeated });

  useEffect(() => {
    encounterRef.current = { enemyId, enemyHealthPercent, enemyDefeated };
  }, [enemyId, enemyHealthPercent, enemyDefeated]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let game: import("phaser").Game | undefined;

    // Phaser reads browser globals during module initialization: load it only after mount.
    void Promise.all([
      import("phaser"),
      import("../game/NebulaScene")
    ]).then(([phaserModule, { NebulaScene }]) => {
      if (disposed || !hostRef.current) return;
      const Phaser = phaserModule.default;
      game = new Phaser.Game({
        type: Phaser.CANVAS,
        parent: host,
        backgroundColor: "#101b2c",
        scene: [NebulaScene],
        scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
        render: { antialias: true, pixelArt: false, roundPixels: false },
        fps: { target: 30, forceSetTimeOut: true },
        audio: { noAudio: true }
      });
      gameRef.current = game;

      game.events.once(Phaser.Core.Events.READY, () => {
        if (disposed || !game) return;
        const scene = game.scene.getScene("NebulaScene") as InstanceType<typeof NebulaScene>;
        scene.updateEncounter(
          encounterRef.current.enemyId,
          encounterRef.current.enemyHealthPercent,
          encounterRef.current.enemyDefeated
        );
        onReady?.();
      });
    }).catch((error: unknown) => {
      if (!disposed) console.error("Unable to initialize the NÉBULA arena.", error);
    });

    return () => {
      disposed = true;
      game?.destroy(true);
      gameRef.current = null;
    };
  }, [onReady]);

  useEffect(() => {
    const game = gameRef.current;
    if (!game) return;
    const scene = game.scene.getScene("NebulaScene") as import("../game/NebulaScene").NebulaScene;
    if (scene.scene.isActive()) scene.updateEncounter(enemyId, enemyHealthPercent, enemyDefeated);
  }, [enemyId, enemyHealthPercent, enemyDefeated]);

  return <div className="game-viewport" ref={hostRef} aria-label="Champ de bataille de NÉBULA" />;
}

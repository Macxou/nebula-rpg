import { useEffect, useRef } from "react";

interface GameViewportProps {
  onReady?: () => void;
}

export function GameViewport({ onReady }: GameViewportProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let game: import("phaser").Game | undefined;

    // Phaser inspects browser globals at module initialization, so it must
    // only be imported after the component has mounted in the browser.
    void Promise.all([
      import("phaser"),
      import("../game/NebulaScene"),
    ]).then(([phaserModule, { NebulaScene }]) => {
      if (disposed || !hostRef.current) return;

      const Phaser = phaserModule.default;
      game = new Phaser.Game({
        type: Phaser.CANVAS,
        parent: host,
        backgroundColor: "#101b2c",
        scene: [NebulaScene],
        scale: {
          mode: Phaser.Scale.RESIZE,
          width: "100%",
          height: "100%",
        },
        render: {
          antialias: true,
          pixelArt: false,
          roundPixels: false,
        },
        audio: { noAudio: true },
      });

      game.events.once(Phaser.Core.Events.READY, () => {
        if (!disposed) onReady?.();
      });
    }).catch((error: unknown) => {
      console.error("Unable to initialize the NÉBULA game scene.", error);
    });

    return () => {
      disposed = true;
      game?.destroy(true);
    };
  }, [onReady]);

  return <div className="game-viewport" ref={hostRef} aria-label="Champ de bataille de NÉBULA" />;
}

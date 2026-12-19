import { useEffect, useRef } from "react";

export interface ExplorationInteraction {
  id: string;
  title: string;
  detail: string;
}

interface GameViewportProps {
  onReady?: () => void;
  onError?: () => void;
  onInteract?: (interaction: ExplorationInteraction) => void;
}

export function GameViewport({ onReady, onError, onInteract }: GameViewportProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let disposed = false;
    let game: import("phaser").Game | undefined;

    void Promise.all([
      import("phaser"),
      import("../game/ExplorationScene"),
    ]).then(([phaserModule, { ExplorationScene }]) => {
      if (disposed || !hostRef.current) return;
      const Phaser = phaserModule.default;
      game = new Phaser.Game({
        type: Phaser.CANVAS,
        parent: host,
        backgroundColor: "#182e2b",
        scene: [ExplorationScene],
        scale: {
          mode: Phaser.Scale.RESIZE,
          width: "100%",
          height: "100%",
        },
        render: {
          antialias: false,
          pixelArt: true,
          roundPixels: true,
        },
        input: { activePointers: 3 },
        audio: { noAudio: true },
      });

      game.events.once("nebula-exploration-ready", () => {
        if (!disposed) onReady?.();
      });
      game.events.once("nebula-exploration-error", () => {
        if (!disposed) onError?.();
      });
      game.events.on("nebula-poi-interact", (interaction: ExplorationInteraction) => {
        if (!disposed) onInteract?.(interaction);
      });
    }).catch((error: unknown) => {
      console.error("Unable to initialize the NÉBULA exploration scene.", error);
      if (!disposed) onError?.();
    });

    return () => {
      disposed = true;
      game?.destroy(true);
    };
  }, [onReady, onError, onInteract]);

  return <div className="game-viewport exploration-viewport" ref={hostRef} aria-label="Village de Brumeterre : exploration libre" />;
}

import { useEffect, useRef } from "react";
import Phaser from "phaser";
import { NebulaScene } from "../game/NebulaScene";

interface GameViewportProps {
  onReady?: () => void;
}

export function GameViewport({ onReady }: GameViewportProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const game = new Phaser.Game({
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
      fps: { target: 30, forceSetTimeOut: true },
      audio: { noAudio: true },
    });

    game.events.once(Phaser.Core.Events.READY, () => onReady?.());

    return () => {
      game.destroy(true);
    };
  }, [onReady]);

  return <div className="game-viewport" ref={hostRef} aria-label="Champ de bataille de NÉBULA" />;
}

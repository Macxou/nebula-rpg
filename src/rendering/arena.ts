import Phaser from "phaser";

export class ArenaScene extends Phaser.Scene {
  constructor() {
    super("arena");
  }

  create() {
    const graphics = this.add.graphics();
    const centerX = this.scale.width / 2;
    const centerY = this.scale.height / 2 + 8;
    graphics.fillStyle(0x171b35, 1);
    graphics.fillPoints([
      new Phaser.Geom.Point(centerX, centerY - 92),
      new Phaser.Geom.Point(centerX + 164, centerY),
      new Phaser.Geom.Point(centerX, centerY + 92),
      new Phaser.Geom.Point(centerX - 164, centerY)
    ], true);
    graphics.lineStyle(1, 0x343b66, 0.8);
    for (let i = -3; i <= 3; i += 1) {
      graphics.lineBetween(centerX + i * 41, centerY - 92 + Math.abs(i) * 23, centerX + i * 41, centerY + 92 - Math.abs(i) * 23);
      graphics.lineBetween(centerX - 164 + Math.abs(i) * 41, centerY + i * 23, centerX + 164 - Math.abs(i) * 41, centerY + i * 23);
    }
    graphics.fillStyle(0x9b6cff, 1);
    graphics.fillCircle(centerX - 52, centerY + 8, 15);
    graphics.lineStyle(3, 0x53e6ee, 0.9);
    graphics.strokeCircle(centerX - 52, centerY + 8, 22);
    graphics.fillStyle(0xf078a8, 1);
    graphics.fillCircle(centerX + 72, centerY - 10, 18);
    graphics.fillStyle(0xffc2dd, 0.9);
    graphics.fillCircle(centerX + 72, centerY - 10, 7);
  }
}

export function createArena(parent: HTMLElement): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: 360,
    height: 210,
    transparent: true,
    scene: [ArenaScene],
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, pixelArt: false }
  });
}
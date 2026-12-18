import Phaser from "phaser";

export class NebulaScene extends Phaser.Scene {
  private world?: Phaser.GameObjects.Container;
  private enemy?: Phaser.GameObjects.Container;

  constructor() {
    super("NebulaScene");
  }

  create() {
    this.reduceMotion = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.world = this.add.container(0, 0);
    this.drawWorld();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.drawWorld, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.drawWorld, this);
    });
  }

  private drawWorld() {
    if (!this.world) return;

    this.tweens.killAll();
    this.world.removeAll(true);
    const width = this.scale.width;
    const height = this.scale.height;
    const centerX = width * 0.5;
    const groundY = height * 0.73;
    const floor = this.add.graphics();

    floor.fillGradientStyle(0x24364a, 0x24364a, 0x101b2c, 0x101b2c, 1);
    floor.fillRect(0, 0, width, height);
    floor.fillStyle(0x30475a, 0.9);
    floor.fillPoints([
      new Phaser.Geom.Point(centerX, groundY - height * 0.22),
      new Phaser.Geom.Point(width * 0.94, groundY),
      new Phaser.Geom.Point(centerX, groundY + height * 0.22),
      new Phaser.Geom.Point(width * 0.06, groundY),
    ], true);
    floor.lineStyle(2, 0x8ba9ae, 0.18);
    floor.strokePoints([
      new Phaser.Geom.Point(centerX, groundY - height * 0.22),
      new Phaser.Geom.Point(width * 0.94, groundY),
      new Phaser.Geom.Point(centerX, groundY + height * 0.22),
      new Phaser.Geom.Point(width * 0.06, groundY),
    ], true);
    this.world.add(floor);

    const ambient = this.add.graphics();
    ambient.fillStyle(0x79d9d2, 0.1);
    ambient.fillCircle(centerX, height * 0.27, Math.min(width, height) * 0.27);
    ambient.fillStyle(0xc5a5ff, 0.12);
    ambient.fillCircle(centerX + width * 0.24, height * 0.19, Math.min(width, height) * 0.1);
    this.world.add(ambient);

    this.addPillar(width * 0.15, height * 0.46, 0.85);
    this.addPillar(width * 0.84, height * 0.42, 1.05);
    this.addCrystal(width * 0.23, height * 0.69, 0.8);
    this.addCrystal(width * 0.77, height * 0.68, 0.65);

    const hero = this.add.container(centerX - width * 0.16, groundY - height * 0.03);
    const heroShadow = this.add.ellipse(0, 35, 54, 18, 0x050b16, 0.45);
    const cloak = this.add.graphics();
    cloak.fillStyle(0x273b63, 1);
    cloak.fillPoints([
      new Phaser.Geom.Point(-18, -28), new Phaser.Geom.Point(18, -28),
      new Phaser.Geom.Point(28, 29), new Phaser.Geom.Point(0, 44),
      new Phaser.Geom.Point(-28, 29),
    ], true);
    cloak.fillStyle(0x9d8bd9, 1);
    cloak.fillTriangle(-17, -29, 0, -49, 17, -29);
    cloak.fillStyle(0xd7c9a2, 1);
    cloak.fillCircle(0, -34, 13);
    cloak.fillStyle(0x17233c, 1);
    cloak.fillRect(-13, -38, 26, 7);
    cloak.fillStyle(0x7de0d1, 1);
    cloak.fillCircle(5, -34, 2);
    hero.add([heroShadow, cloak]);
    this.world.add(hero);

    this.enemy = this.add.container(centerX + width * 0.17, groundY - height * 0.06);
    const enemyShadow = this.add.ellipse(0, 39, 82, 22, 0x050b16, 0.5);
    const body = this.add.graphics();
    body.fillStyle(0x243c48, 1);
    body.fillPoints([
      new Phaser.Geom.Point(-31, -15), new Phaser.Geom.Point(-23, -55),
      new Phaser.Geom.Point(0, -76), new Phaser.Geom.Point(23, -55),
      new Phaser.Geom.Point(31, -15), new Phaser.Geom.Point(0, 23),
    ], true);
    body.fillStyle(0x547b7a, 1);
    body.fillTriangle(-22, -52, -38, -83, -5, -66);
    body.fillTriangle(22, -52, 38, -83, 5, -66);
    body.fillStyle(0xe4b978, 1);
    body.fillCircle(-10, -43, 4);
    body.fillCircle(10, -43, 4);
    body.fillStyle(0x14252e, 1);
    body.fillEllipse(0, -18, 25, 13);
    this.enemy.add([enemyShadow, body]);
    this.world.add(this.enemy);

    this.tweens.add({
      targets: this.enemy,
      y: this.enemy.y - 7,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  private addPillar(x: number, y: number, scale: number) {
    const pillar = this.add.graphics({ x, y });
    pillar.setScale(scale);
    pillar.fillStyle(0x17283a, 0.9);
    pillar.fillPoints([
      new Phaser.Geom.Point(-22, 0), new Phaser.Geom.Point(22, 0),
      new Phaser.Geom.Point(17, 100), new Phaser.Geom.Point(-17, 100),
    ], true);
    pillar.fillStyle(0x49616c, 1);
    pillar.fillRect(-25, -9, 50, 13);
    pillar.fillStyle(0x7ed7ce, 0.8);
    pillar.fillRect(-3, 18, 6, 48);
    this.world?.add(pillar);
  }

  private addCrystal(x: number, y: number, scale: number) {
    const crystal = this.add.graphics({ x, y });
    crystal.setScale(scale);
    crystal.fillStyle(0x64cfc7, 0.9);
    crystal.fillPoints([
      new Phaser.Geom.Point(0, -28), new Phaser.Geom.Point(13, -8),
      new Phaser.Geom.Point(8, 24), new Phaser.Geom.Point(-8, 24),
      new Phaser.Geom.Point(-13, -8),
    ], true);
    crystal.fillStyle(0xc5fff2, 0.65);
    crystal.fillTriangle(0, -28, 0, 15, -13, -8);
    this.world?.add(crystal);
    this.tweens.add({
      targets: crystal,
      alpha: { from: 0.65, to: 1 },
      duration: 1300,
      yoyo: true,
      repeat: -1,
    });
  }
}

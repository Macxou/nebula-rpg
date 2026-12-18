import Phaser from "phaser";

export class NebulaScene extends Phaser.Scene {
  private background?: Phaser.GameObjects.Image;
  private hero?: Phaser.GameObjects.Image;
  private enemy?: Phaser.GameObjects.Image;
  private heroShadow?: Phaser.GameObjects.Ellipse;
  private enemyShadow?: Phaser.GameObjects.Ellipse;
  private heroAura?: Phaser.GameObjects.Arc;
  private enemyAura?: Phaser.GameObjects.Arc;
  private motes: Phaser.GameObjects.Arc[] = [];

  constructor() {
    super("NebulaScene");
  }

  preload() {
    this.load.image("sanctuary-background", "/assets/sanctuary-background.svg");
    this.load.image("sanctuary-hero", "/assets/astral-hero.svg");
    this.load.image("sanctuary-scout", "/assets/sanctuary-scout.svg");
  }

  create() {
    this.background = this.add.image(0, 0, "sanctuary-background").setOrigin(0.5);
    this.heroAura = this.add.circle(0, 0, 76, 0x65d8ca, 0.12);
    this.enemyAura = this.add.circle(0, 0, 92, 0x6bbbc0, 0.13);
    this.heroShadow = this.add.ellipse(0, 0, 78, 20, 0x020914, 0.58);
    this.enemyShadow = this.add.ellipse(0, 0, 104, 24, 0x020914, 0.62);
    this.hero = this.add.image(0, 0, "sanctuary-hero").setOrigin(0.5, 1);
    this.enemy = this.add.image(0, 0, "sanctuary-scout").setOrigin(0.5, 1);

    this.createAmbientMotes();
    this.layoutScene();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layoutScene, this);

    this.tweens.add({
      targets: this.enemy,
      y: "-=7",
      duration: 1850,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.tweens.add({
      targets: this.hero,
      y: "-=2",
      duration: 2400,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.tweens.add({
      targets: [this.heroAura, this.enemyAura],
      alpha: { from: 0.08, to: 0.2 },
      scale: { from: 0.92, to: 1.08 },
      duration: 2100,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layoutScene, this);
      this.tweens.killAll();
      this.motes = [];
    });
  }

  private layoutScene() {
    if (!this.background || !this.hero || !this.enemy || !this.heroShadow || !this.enemyShadow || !this.heroAura || !this.enemyAura) {
      return;
    }

    const width = this.scale.width;
    const height = this.scale.height;
    const backgroundScale = Math.max(width / 1600, height / 900);
    this.background.setPosition(width / 2, height / 2).setScale(backgroundScale);

    const characterScale = Math.max(0.28, Math.min(0.86, Math.min(width / 900, height / 620) * 0.82));
    const groundY = height * 0.88;
    const heroX = width * 0.35;
    const enemyX = width * 0.68;

    this.hero.setPosition(heroX, groundY).setScale(characterScale);
    this.enemy.setPosition(enemyX, groundY - height * 0.015).setScale(characterScale * 0.98);
    this.heroShadow.setPosition(heroX, groundY - 2).setScale(characterScale);
    this.enemyShadow.setPosition(enemyX, groundY - 2).setScale(characterScale);
    this.heroAura.setPosition(heroX, groundY - height * 0.28).setScale(characterScale * 1.25);
    this.enemyAura.setPosition(enemyX, groundY - height * 0.3).setScale(characterScale * 1.3);

    this.motes.forEach((mote, index) => {
      mote.setPosition(width * (0.12 + (index * 0.137) % 0.76), height * (0.18 + (index % 4) * 0.13));
      mote.setScale(Math.max(0.6, Math.min(1.2, width / 900)));
    });
  }

  private createAmbientMotes() {
    for (let index = 0; index < 10; index += 1) {
      const mote = this.add.circle(0, 0, index % 3 === 0 ? 2 : 1.3, 0xb9f5e8, 0.42);
      this.motes.push(mote);
      this.tweens.add({
        targets: mote,
        y: "-=24",
        alpha: { from: 0.12, to: 0.62 },
        duration: 2600 + index * 170,
        delay: index * 130,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }
}

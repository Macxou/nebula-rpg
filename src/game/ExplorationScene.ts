import Phaser from "phaser";
import { findPath, resolveAxisPosition, type Position } from "./movement";
import { createBrumeterreTerrain, MAP_COLUMNS, MAP_ROWS, TILE_SIZE } from "./terrain";

type Obstacle = { x: number; y: number; width: number; height: number };
type PointOfInterest = { id: string; x: number; y: number; title: string; detail: string };

const WORLD = { width: TILE_SIZE * MAP_COLUMNS, height: TILE_SIZE * MAP_ROWS };
const OBSTACLES: Obstacle[] = [
  { x: 260, y: 170, width: 270, height: 180 },
  { x: 650, y: 130, width: 210, height: 150 },
  { x: 1110, y: 190, width: 280, height: 175 },
  { x: 270, y: 730, width: 250, height: 190 },
  { x: 1130, y: 760, width: 300, height: 180 },
  { x: 820, y: 470, width: 120, height: 90 },
  { x: 1460, y: 470, width: 90, height: 190 },
  // Tree trunks from the decorative prop layer; canopies remain walk-under.
  { x: 66, y: 114, width: 28, height: 20 },
  { x: 146, y: 104, width: 28, height: 20 },
  { x: 76, y: 269, width: 28, height: 20 },
  { x: 151, y: 374, width: 28, height: 20 },
  { x: 76, y: 849, width: 28, height: 20 },
  { x: 146, y: 1019, width: 28, height: 20 },
  { x: 266, y: 1089, width: 28, height: 20 },
  { x: 486, y: 1049, width: 28, height: 20 },
  { x: 636, y: 1119, width: 28, height: 20 },
  { x: 1066, y: 1089, width: 28, height: 20 },
  { x: 1236, y: 1094, width: 28, height: 20 },
  { x: 1616, y: 1059, width: 28, height: 20 },
  { x: 1696, y: 939, width: 28, height: 20 },
  { x: 1676, y: 249, width: 28, height: 20 },
  { x: 1566, y: 119, width: 28, height: 20 },
  { x: 1436, y: 104, width: 28, height: 20 },
  { x: 1006, y: 89, width: 28, height: 20 },
  { x: 936, y: 89, width: 28, height: 20 },
  { x: 536, y: 89, width: 28, height: 20 },
  { x: 26, y: 529, width: 28, height: 20 },
  { x: 1716, y: 529, width: 28, height: 20 },
  // Low rocks and dense shrubs.
  { x: 712, y: 900, width: 28, height: 18 },
  { x: 1002, y: 270, width: 28, height: 18 },
  { x: 1442, y: 520, width: 28, height: 18 },
];
const PLACES: PointOfInterest[] = [
  { id: "inn", x: 395, y: 395, title: "Auberge de l'Étoile", detail: "Les voyageurs s'y retrouvent avant de partir à l'aventure." },
  { id: "forge", x: 755, y: 340, title: "Forge de Brumeterre", detail: "La forge est encore froide. Elle ouvrira après votre première quête." },
  { id: "sanctuary", x: 1245, y: 435, title: "Sanctuaire des pactes", detail: "Le pacte avec Flammèche est actif. D'autres invocations pourront être liées ici." },
  { id: "mine", x: 880, y: 835, title: "Entrée de la mine", detail: "Une galerie ancienne descend sous la ville. L'accès sera bientôt dégagé." },
  { id: "marches-gate", x: 1515, y: 835, title: "Porte des Marches", detail: "Au-delà de cette porte s'étend la première région sauvage." },
];
const GUIDE: PointOfInterest = { id: "emissary", x: 930, y: 510, title: "Émissaire", detail: "Bienvenue à Brumeterre. La Porte des Marches est libre ; les premières créatures vous attendent au-delà." };
const INTERACTABLES = [...PLACES, GUIDE];

export class ExplorationScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private lastFootstepAt = 0;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private obstacles: Obstacle[] = [...OBSTACLES, ...PLACES.map((place) => ({ x: place.x - 34, y: place.y - 31, width: 68, height: 58 })), { x: GUIDE.x - 22, y: GUIDE.y - 18, width: 44, height: 38 }];
  private destination: Phaser.Math.Vector2 | null = null;
  private destinationPath: Phaser.Math.Vector2[] = [];
  private joystickPointerId: number | null = null;
  private joystickVector = new Phaser.Math.Vector2();
  private joystickGraphics!: Phaser.GameObjects.Graphics;
  private statusText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private interactButton!: Phaser.GameObjects.Text;
  private lastInteractionAt = 0;
  private facingFrame = 1;
  private loadFailed = false;
  private lastPositionReportAt = 0;
  private lastReportedPosition: Position = { x: 930, y: 665 };

  preload() {
    this.load.on("loaderror", () => {
      this.loadFailed = true;
      this.game.events.emit("nebula-exploration-error");
    });
    this.load.spritesheet("terrain-tiles", "/assets/world/terrain-tiles.svg", { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE });
    this.load.image("brumeterre-props", "/assets/world/brumeterre-map.svg");
    this.load.image("brumeterre-atmosphere", "/assets/world/brumeterre-atmosphere.svg");
    this.load.spritesheet("adventurer", "/assets/world/adventurer.svg", { frameWidth: 48, frameHeight: 64 });
    this.load.image("village-emissary", "/assets/world/village-emissary.svg");
  }

  constructor() {
    super("ExplorationScene");
  }

  create() {
    try {
      if (this.loadFailed) {
        this.game.events.emit("nebula-exploration-error");
        this.scene.stop();
        return;
      }

      this.drawWorld();
      this.createPlaces();
      this.createPlayer();
      this.createPlayerAnimations();

      this.keys = this.input.keyboard!.addKeys({
        up: Phaser.Input.Keyboard.KeyCodes.W,
        down: Phaser.Input.Keyboard.KeyCodes.S,
        left: Phaser.Input.Keyboard.KeyCodes.A,
        right: Phaser.Input.Keyboard.KeyCodes.D,
        arrowUp: Phaser.Input.Keyboard.KeyCodes.UP,
        arrowDown: Phaser.Input.Keyboard.KeyCodes.DOWN,
        arrowLeft: Phaser.Input.Keyboard.KeyCodes.LEFT,
        arrowRight: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        interact: Phaser.Input.Keyboard.KeyCodes.E,
      }) as Record<string, Phaser.Input.Keyboard.Key>;

      this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
      this.cameras.main.startFollow(this.player, true, 0.09, 0.09);
      this.cameras.main.setZoom(1);

      this.statusText = this.add.text(18, 18, "BRUMETERRE  ·  VILLAGE DU REFUGE", {
        fontFamily: "Georgia, serif", fontSize: "16px", color: "#f0e2bd",
        backgroundColor: "#14241ddd", padding: { x: 12, y: 9 },
      }).setScrollFactor(0).setDepth(100);
      this.promptText = this.add.text(18, 62, "Explorez le village. Approchez-vous d'un lieu et appuyez sur E.", {
        fontFamily: "Arial, sans-serif", fontSize: "12px", color: "#d5e0d0",
        backgroundColor: "#14241dcc", padding: { x: 10, y: 8 }, wordWrap: { width: 360 },
      }).setScrollFactor(0).setDepth(100);
      this.joystickGraphics = this.add.graphics().setScrollFactor(0).setDepth(110);
      this.interactButton = this.add.text(this.scale.width - 18, this.scale.height - 82, "INTERAGIR", {
        fontFamily: "Arial, sans-serif", fontSize: "14px", fontStyle: "bold", color: "#10251e",
        backgroundColor: "#e5c77d", padding: { x: 16, y: 13 },
      }).setOrigin(1, 0.5).setScrollFactor(0).setDepth(120).setVisible(false);

      this.input.on("pointerdown", this.handlePointerDown, this);
      this.input.on("pointermove", this.handlePointerMove, this);
      this.input.on("pointerup", this.handlePointerUp, this);
      this.input.on("pointerupoutside", this.handlePointerUp, this);

      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        this.input.off("pointerdown", this.handlePointerDown, this);
        this.input.off("pointermove", this.handlePointerMove, this);
        this.input.off("pointerup", this.handlePointerUp, this);
        this.input.off("pointerupoutside", this.handlePointerUp, this);
      });

      this.time.delayedCall(0, () => this.game.events.emit("nebula-exploration-ready"));
    } catch (error) {
      console.error("Unable to create the NÉBULA exploration scene.", error);
      this.game.events.emit("nebula-exploration-error");
      this.scene.stop();
    }
  }

  update(_time: number, delta: number) {
    if (!this.player || !this.keys) return;
    const dt = Math.min(delta, 40) / 1000;
    const keyboard = new Phaser.Math.Vector2(
      Number(this.keys.right.isDown || this.keys.arrowRight.isDown) - Number(this.keys.left.isDown || this.keys.arrowLeft.isDown),
      Number(this.keys.down.isDown || this.keys.arrowDown.isDown) - Number(this.keys.up.isDown || this.keys.arrowUp.isDown),
    );
    const hasKeyboard = keyboard.lengthSq() > 0;
    const movement = hasKeyboard ? keyboard.normalize() : this.joystickVector.clone();

    if (!hasKeyboard && movement.lengthSq() < 0.01 && this.destination) {
      movement.set(this.destination.x - this.player.x, this.destination.y - this.player.y);
      if (movement.length() < 9) {
        this.destination = this.destinationPath.shift() ?? null;
        if (this.destination) {
          movement.set(this.destination.x - this.player.x, this.destination.y - this.player.y);
        } else {
          movement.set(0, 0);
        }
      }
      if (movement.length() >= 9) movement.normalize();
    } else if (hasKeyboard || this.joystickVector.lengthSq() > 0.01) {
      this.destination = null;
      this.destinationPath = [];
    }

    if (movement.lengthSq() > 0.01) {
      if (movement.y < -0.15) {
        this.facingFrame = 7;
        this.player.setFlipX(false).play("walk-up", true);
      } else if (movement.y > 0.15) {
        this.facingFrame = 1;
        this.player.setFlipX(false).play("walk-down", true);
      } else {
        this.facingFrame = 4;
        this.player.setFlipX(movement.x < 0).play("walk-side", true);
      }
    } else {
      this.player.anims.stop();
      this.player.setFrame(this.facingFrame);
    }

    const speed = 190;
    const dx = movement.x * speed * dt;
    const dy = movement.y * speed * dt;
    this.moveAxis(dx, 0);
    this.moveAxis(0, dy);
    this.player.setDepth(this.player.y + 20);
    this.playerShadow.setPosition(this.player.x, this.player.y + 5).setDepth(this.player.y + 2);
    if (movement.lengthSq() > 0.01 && this.time.now - this.lastFootstepAt > 190) {
      this.lastFootstepAt = this.time.now;
      const dust = this.add.circle(this.player.x + Phaser.Math.Between(-5, 5), this.player.y + 7, 2, 0xd7c39a, 0.42)
        .setDepth(this.player.y + 3);
      this.tweens.add({
        targets: dust,
        alpha: 0,
        scale: 2.2,
        y: dust.y + 5,
        duration: 360,
        onComplete: () => dust.destroy(),
      });
    }
    this.reportPlayerPosition();

    const nearby = this.findNearbyPlace();
    if (nearby) {
      this.promptText.setText(`${nearby.title}  ·  Appuyez sur E ou touchez INTERAGIR`);
      this.interactButton.setPosition(this.scale.width - 18, this.scale.height - 82).setVisible(true);
      if (Phaser.Input.Keyboard.JustDown(this.keys.interact)) this.interact(nearby);
    } else {
      this.interactButton.setVisible(false);
      if (!this.destination && movement.lengthSq() === 0) {
        this.promptText.setText("Explorez le village. Approchez-vous d'un lieu pour interagir.");
      }
    }

    this.drawJoystick();
  }


  private reportPlayerPosition() {
    if (!this.player || this.time.now - this.lastPositionReportAt < 250) return;
    if (Phaser.Math.Distance.Between(
      this.player.x, this.player.y,
      this.lastReportedPosition.x, this.lastReportedPosition.y
    ) < 18) return;

    this.lastPositionReportAt = this.time.now;
    this.lastReportedPosition = { x: Math.round(this.player.x), y: Math.round(this.player.y) };
    this.game.events.emit("nebula-player-position", this.lastReportedPosition);
  }

  private drawWorld() {
    const tilemap = this.make.tilemap({
      tileWidth: TILE_SIZE,
      tileHeight: TILE_SIZE,
      width: MAP_COLUMNS,
      height: MAP_ROWS,
    });
    const tileset = tilemap.addTilesetImage("terrain-tiles", "terrain-tiles", TILE_SIZE, TILE_SIZE, 0, 0);
    if (!tileset) throw new Error("Unable to create the Brumeterre terrain tileset.");

    const ground = tilemap.createBlankLayer("ground", tileset, 0, 0);
    if (!ground) throw new Error("Unable to create the Brumeterre ground layer.");

    const terrain = createBrumeterreTerrain();
    terrain.forEach((row, y) => {
      row.forEach((tileIndex, x) => ground.putTileAt(tileIndex, x, y));
    });

    ground.setDepth(-20);
    this.add.image(0, 0, "brumeterre-props").setOrigin(0).setDepth(-10);
    this.add.image(0, 0, "brumeterre-atmosphere").setOrigin(0).setDepth(-5);
    this.createAmbientLife();
  }


  private createAmbientLife() {
    // A small deterministic set of fireflies adds life without a per-frame update loop.
    const fireflies = [
      [205, 575], [315, 645], [585, 570], [670, 760],
      [805, 455], [1015, 610], [1170, 535], [1375, 625],
      [1510, 730], [760, 1015], [1080, 970], [460, 900],
    ] as const;

    fireflies.forEach(([x, y], index) => {
      const mote = this.add.circle(x, y, index % 3 === 0 ? 2.5 : 1.8, 0xf3d98c, 0.18)
        .setDepth(y + 4);
      this.tweens.add({
        targets: mote,
        alpha: { from: 0.12, to: index % 2 === 0 ? 0.78 : 0.48 },
        y: y - 10 - (index % 3) * 3,
        duration: 1700 + index * 115,
        delay: index * 190,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });

    // Lantern light breathes gently; all tweens are scene-owned and stop on shutdown.
    const lanterns = [[524, 530], [1269, 530], [934, 700]] as const;
    lanterns.forEach(([x, y], index) => {
      const glow = this.add.circle(x, y, 19, 0xf2bd68, 0.11).setDepth(y - 1);
      const flame = this.add.circle(x, y - 7, 3, 0xffe6a1, 0.82).setDepth(y + 1);
      this.tweens.add({
        targets: glow,
        alpha: { from: 0.07, to: 0.2 },
        scale: { from: 0.82, to: 1.18 },
        duration: 1250 + index * 170,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
      this.tweens.add({
        targets: flame,
        alpha: { from: 0.62, to: 1 },
        scale: { from: 0.85, to: 1.15 },
        duration: 720 + index * 90,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });
  }

  private createPlaces() {
    PLACES.forEach((place) => {
      this.add.text(place.x, place.y + 42, place.title, {
        fontFamily: "Arial, sans-serif", fontSize: "13px", color: "#f5e8c5",
        stroke: "#263b2c", strokeThickness: 5,
      }).setOrigin(0.5).setDepth(place.y + 45);
    });

    const emissaryShadow = this.add.ellipse(GUIDE.x, GUIDE.y + 1, 28, 8, 0x07150e, 0.42)
      .setDepth(GUIDE.y - 1);
    const emissary = this.add.sprite(GUIDE.x, GUIDE.y, "village-emissary")
      .setOrigin(0.5, 0.88)
      .setDepth(GUIDE.y + 1);
    const questMarker = this.add.text(GUIDE.x, GUIDE.y - 67, "✦", {
      fontFamily: "Georgia, serif", fontSize: "20px", color: "#f3d48b",
      stroke: "#59472d", strokeThickness: 3,
    }).setOrigin(0.5).setDepth(GUIDE.y + 3);
    this.tweens.add({
      targets: emissary,
      y: GUIDE.y - 3,
      duration: 1450,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.tweens.add({
      targets: emissaryShadow,
      scaleX: { from: 1, to: 0.88 },
      alpha: { from: 0.42, to: 0.3 },
      duration: 1450,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.tweens.add({
      targets: questMarker,
      y: GUIDE.y - 73,
      alpha: { from: 0.72, to: 1 },
      duration: 1050,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
    this.add.text(GUIDE.x, GUIDE.y + 37, "Émissaire", {
      fontFamily: "Arial, sans-serif", fontSize: "12px", color: "#f5e8c5",
      stroke: "#263b2c", strokeThickness: 5,
    }).setOrigin(0.5).setDepth(GUIDE.y + 40);
  }

  private createPlayer() {
    const initialPosition = this.registry.get("nebula.startPosition") as Position | undefined;
    const spawn = initialPosition ?? { x: 930, y: 665 };
    this.player = this.add.sprite(spawn.x, spawn.y, "adventurer", 0)
      .setOrigin(0.5, 0.88)
      .setDepth(spawn.y + 20);
    this.playerShadow = this.add.ellipse(spawn.x, spawn.y + 5, 27, 9, 0x07150e, 0.48)
      .setDepth(spawn.y + 2);
    this.lastReportedPosition = { x: spawn.x, y: spawn.y };
    this.game.events.emit("nebula-player-position", this.lastReportedPosition);
  }

  private createPlayerAnimations() {
    this.anims.create({
      key: "walk-down",
      frames: this.anims.generateFrameNumbers("adventurer", { start: 0, end: 2 }),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: "walk-side",
      frames: this.anims.generateFrameNumbers("adventurer", { start: 3, end: 5 }),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: "walk-up",
      frames: this.anims.generateFrameNumbers("adventurer", { start: 6, end: 8 }),
      frameRate: 8,
      repeat: -1,
    });
  }

  private moveAxis(dx: number, dy: number) {
    const nextX = resolveAxisPosition({ x: this.player.x, y: this.player.y }, dx, "x", this.obstacles, WORLD, { width: 20, height: 20 });
    const nextY = resolveAxisPosition({ x: nextX, y: this.player.y }, dy, "y", this.obstacles, WORLD, { width: 20, height: 20 });
    this.player.setPosition(nextX, nextY);
  }

  private handlePointerDown(pointer: Phaser.Input.Pointer) {
    if (pointer.x < 155 && pointer.y > this.scale.height - 190) {
      this.destination = null;
      this.destinationPath = [];
      this.joystickPointerId = pointer.id;
      this.updateJoystick(pointer);
      return;
    }
    if (this.interactButton?.visible && this.interactButton.getBounds().contains(pointer.x, pointer.y)) {
      const nearby = this.findNearbyPlace();
      if (nearby) this.interact(nearby);
      return;
    }
    const clickedPlace = this.findPlaceAt(pointer.worldX, pointer.worldY);
    if (clickedPlace && Phaser.Math.Distance.Between(this.player.x, this.player.y, clickedPlace.x, clickedPlace.y) < 100) {
      this.destination = null;
      this.destinationPath = [];
      this.interact(clickedPlace);
      return;
    }
    const path = findPath(
      { x: this.player.x, y: this.player.y },
      { x: pointer.worldX, y: pointer.worldY },
      this.obstacles,
      WORLD,
      { width: 20, height: 20 },
      TILE_SIZE
    );
    this.destinationPath = path.map((point) => new Phaser.Math.Vector2(point.x, point.y));
    this.destination = this.destinationPath.shift() ?? null;
    if (!this.destination) this.promptText.setText("Aucun chemin accessible vers cette destination.");
  }

  private handlePointerMove(pointer: Phaser.Input.Pointer) {
    if (this.joystickPointerId === pointer.id) this.updateJoystick(pointer);
  }

  private handlePointerUp(pointer: Phaser.Input.Pointer) {
    if (this.joystickPointerId !== pointer.id) return;
    this.joystickPointerId = null;
    this.joystickVector.set(0, 0);
  }

  private updateJoystick(pointer: Phaser.Input.Pointer) {
    const center = new Phaser.Math.Vector2(78, this.scale.height - 88);
    const vector = new Phaser.Math.Vector2(pointer.x - center.x, pointer.y - center.y);
    if (vector.length() > 48) vector.setLength(48);
    this.joystickVector.copy(vector).scale(1 / 48);
    this.destination = null;
    this.destinationPath = [];
  }

  private drawJoystick() {
    const centerX = 78;
    const centerY = this.scale.height - 88;
    this.joystickGraphics.clear();
    this.joystickGraphics.fillStyle(0x071510, 0.34);
    this.joystickGraphics.fillCircle(centerX, centerY, 53);
    this.joystickGraphics.lineStyle(2, 0xc3dfc5, 0.42);
    this.joystickGraphics.strokeCircle(centerX, centerY, 53);
    this.joystickGraphics.fillStyle(0xd0e7d4, 0.45);
    this.joystickGraphics.fillCircle(centerX + this.joystickVector.x * 36, centerY + this.joystickVector.y * 36, 19);
  }

  private findNearbyPlace() {
    return INTERACTABLES.find((place) => Phaser.Math.Distance.Between(this.player.x, this.player.y, place.x, place.y) < 78) ?? null;
  }

  private findPlaceAt(x: number, y: number) {
    return INTERACTABLES.find((place) => Phaser.Math.Distance.Between(x, y, place.x, place.y) < 62) ?? null;
  }

  private interact(place: PointOfInterest) {
    const now = this.time.now;
    if (now - this.lastInteractionAt < 400) return;
    this.lastInteractionAt = now;
    this.statusText.setText(place.title.toLocaleUpperCase("fr-FR"));
    this.promptText.setText(place.detail);
    this.game.events.emit("nebula-player-position", { x: Math.round(this.player.x), y: Math.round(this.player.y) });
    this.game.events.emit("nebula-poi-interact", { id: place.id, title: place.title, detail: place.detail });
  }
}

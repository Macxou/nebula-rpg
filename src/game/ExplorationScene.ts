import Phaser from "phaser";
import { resolveAxisPosition } from "./movement";

type Obstacle = { x: number; y: number; width: number; height: number };
type PointOfInterest = { x: number; y: number; title: string; detail: string };

const TILE_SIZE = 32;
const MAP_COLUMNS = 57;
const MAP_ROWS = 38;
const WORLD = { width: TILE_SIZE * MAP_COLUMNS, height: TILE_SIZE * MAP_ROWS };
const OBSTACLES: Obstacle[] = [
  { x: 260, y: 170, width: 270, height: 180 },
  { x: 650, y: 130, width: 210, height: 150 },
  { x: 1110, y: 190, width: 280, height: 175 },
  { x: 270, y: 730, width: 250, height: 190 },
  { x: 1130, y: 760, width: 300, height: 180 },
  { x: 820, y: 470, width: 120, height: 90 },
  { x: 1460, y: 470, width: 90, height: 190 },
];
const PLACES: PointOfInterest[] = [
  { x: 395, y: 395, title: "Auberge de l'Étoile", detail: "Les voyageurs s'y retrouvent avant de partir à l'aventure." },
  { x: 755, y: 340, title: "Forge de Brumeterre", detail: "La forge est encore froide. Elle ouvrira après votre première quête." },
  { x: 1245, y: 435, title: "Sanctuaire des pactes", detail: "Les invocations pourront vous accompagner depuis ce sanctuaire." },
  { x: 880, y: 835, title: "Entrée de la mine", detail: "Une galerie ancienne descend sous la ville. L'accès sera bientôt dégagé." },
  { x: 1515, y: 835, title: "Porte des Marches", detail: "Au-delà de cette porte s'étend la première région sauvage." },
];
const GUIDE: PointOfInterest = { x: 930, y: 510, title: "Émissaire", detail: "Bienvenue à Brumeterre. La route vers les Marches s'ouvrira après votre première mission." };
const INTERACTABLES = [...PLACES, GUIDE];

export class ExplorationScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Sprite;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private obstacles: Obstacle[] = [...OBSTACLES, ...PLACES.map((place) => ({ x: place.x - 34, y: place.y - 31, width: 68, height: 58 })), { x: GUIDE.x - 22, y: GUIDE.y - 18, width: 44, height: 38 }];
  private destination: Phaser.Math.Vector2 | null = null;
  private joystickPointerId: number | null = null;
  private joystickVector = new Phaser.Math.Vector2();
  private joystickGraphics!: Phaser.GameObjects.Graphics;
  private statusText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private lastInteractionAt = 0;
  private facingFrame = 1;

  preload() {
    this.load.spritesheet("terrain-tiles", "/assets/world/terrain-tiles.svg", { frameWidth: TILE_SIZE, frameHeight: TILE_SIZE });
    this.load.image("brumeterre-props", "/assets/world/brumeterre-map.svg");
    this.load.spritesheet("adventurer", "/assets/world/adventurer.svg", { frameWidth: 48, frameHeight: 64 });
    this.load.image("village-emissary", "/assets/world/village-emissary.svg");
  }

  constructor() {
    super("ExplorationScene");
  }

  create() {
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
        this.destination = null;
        movement.set(0, 0);
      } else {
        movement.normalize();
      }
    } else if (hasKeyboard || this.joystickVector.lengthSq() > 0.01) {
      this.destination = null;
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
    this.player.setDepth(this.player.y);

    const nearby = this.findNearbyPlace();
    if (nearby) {
      this.promptText.setText(`${nearby.title}  ·  Appuyez sur E pour interagir`);
      if (Phaser.Input.Keyboard.JustDown(this.keys.interact)) this.interact(nearby);
    } else if (!this.destination && movement.lengthSq() === 0) {
      this.promptText.setText("Explorez le village. Approchez-vous d'un lieu pour interagir.");
    }

    this.drawJoystick();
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

    for (let y = 0; y < MAP_ROWS; y += 1) {
      for (let x = 0; x < MAP_COLUMNS; x += 1) {
        const variation = (x * 17 + y * 31 + x * y * 7) % 13;
        const tileIndex = variation === 0 ? 1 : variation === 1 ? 2 : variation === 2 ? 7 : 0;
        ground.putTileAt(tileIndex, x, y);
      }
    }

    const paintPath = (x: number, y: number) => {
      const variation = (x * 11 + y * 19) % 4;
      ground.putTileAt(variation === 0 ? 5 : 4, x, y);
    };
    const verticalPath = (x: number, fromY: number, toY: number) => {
      for (let y = Math.min(fromY, toY); y <= Math.max(fromY, toY); y += 1) paintPath(x, y);
    };
    const horizontalPath = (y: number, fromX: number, toX: number) => {
      for (let x = Math.min(fromX, toX); x <= Math.max(fromX, toX); x += 1) paintPath(x, y);
    };

    horizontalPath(18, 0, MAP_COLUMNS - 1);
    verticalPath(28, 0, MAP_ROWS - 1);
    verticalPath(12, 12, 18);
    verticalPath(23, 10, 18);
    verticalPath(39, 13, 18);
    horizontalPath(26, 27, 28);
    verticalPath(47, 18, 26);

    for (let y = 16; y <= 20; y += 1) {
      for (let x = 25; x <= 31; x += 1) ground.putTileAt(6, x, y);
    }
    ground.setDepth(-20);
    this.add.image(0, 0, "brumeterre-props").setOrigin(0).setDepth(-10);
  }

  private createPlaces() {
    PLACES.forEach((place) => {
      this.add.text(place.x, place.y + 42, place.title, {
        fontFamily: "Arial, sans-serif", fontSize: "13px", color: "#f5e8c5",
        stroke: "#263b2c", strokeThickness: 5,
      }).setOrigin(0.5).setDepth(place.y + 45);
    });

    this.add.sprite(GUIDE.x, GUIDE.y, "village-emissary")
      .setOrigin(0.5, 0.88)
      .setDepth(GUIDE.y + 1);
    this.add.text(GUIDE.x, GUIDE.y + 37, "Émissaire", {
      fontFamily: "Arial, sans-serif", fontSize: "12px", color: "#f5e8c5",
      stroke: "#263b2c", strokeThickness: 5,
    }).setOrigin(0.5).setDepth(GUIDE.y + 40);
  }

  private createPlayer() {
    this.player = this.add.sprite(930, 665, "adventurer", 0)
      .setOrigin(0.5, 0.88)
      .setDepth(665);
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
      this.joystickPointerId = pointer.id;
      this.updateJoystick(pointer);
      return;
    }
    const clickedPlace = this.findPlaceAt(pointer.worldX, pointer.worldY);
    if (clickedPlace && Phaser.Math.Distance.Between(this.player.x, this.player.y, clickedPlace.x, clickedPlace.y) < 100) {
      this.interact(clickedPlace);
      return;
    }
    this.destination = new Phaser.Math.Vector2(pointer.worldX, pointer.worldY);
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
  }
}

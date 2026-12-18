import Phaser from "phaser";

type Obstacle = { x: number; y: number; width: number; height: number };
type PointOfInterest = { x: number; y: number; title: string; detail: string };

const WORLD = { width: 1800, height: 1200 };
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
  private player!: Phaser.GameObjects.Container;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private obstacles: Obstacle[] = [...OBSTACLES, ...PLACES.map((place) => ({ x: place.x - 34, y: place.y - 31, width: 68, height: 58 })), { x: GUIDE.x - 22, y: GUIDE.y - 18, width: 44, height: 38 }];
  private destination: Phaser.Math.Vector2 | null = null;
  private joystickPointerId: number | null = null;
  private joystickVector = new Phaser.Math.Vector2();
  private joystickGraphics!: Phaser.GameObjects.Graphics;
  private statusText!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private lastInteractionAt = 0;

  constructor() {
    super("ExplorationScene");
  }

  create() {
    this.drawWorld();
    this.createPlaces();
    this.createPlayer();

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
    const g = this.add.graphics();
    g.fillGradientStyle(0x263e38, 0x263e38, 0x182e2b, 0x182e2b, 1);
    g.fillRect(0, 0, WORLD.width, WORLD.height);

    // Soft forest floor and a stone road crossing the settlement.
    g.fillStyle(0x315044, 0.52);
    for (let i = 0; i < 95; i += 1) {
      const x = (i * 197 + 73) % WORLD.width;
      const y = (i * 113 + 41) % WORLD.height;
      g.fillCircle(x, y, 16 + (i % 5) * 5);
    }
    g.lineStyle(100, 0x9b9272, 0.9);
    g.beginPath(); g.moveTo(0, 590); g.lineTo(1800, 590); g.strokePath();
    g.lineStyle(84, 0xb5a782, 0.32);
    g.beginPath(); g.moveTo(0, 590); g.lineTo(1800, 590); g.strokePath();
    g.lineStyle(78, 0x9b9272, 0.9);
    g.beginPath(); g.moveTo(930, 0); g.lineTo(930, 1200); g.strokePath();
    g.lineStyle(62, 0xb5a782, 0.3);
    g.beginPath(); g.moveTo(930, 0); g.lineTo(930, 1200); g.strokePath();

    // Small clearings and garden plots.
    g.fillStyle(0x6a7950, 0.85);
    g.fillRoundedRect(80, 90, 125, 80, 12);
    g.fillRoundedRect(1510, 110, 180, 115, 12);
    g.fillStyle(0x8c9a62, 0.55);
    g.fillRoundedRect(100, 110, 85, 40, 7);
    g.fillRoundedRect(1530, 130, 130, 70, 7);

    OBSTACLES.forEach((rect, index) => {
      g.fillStyle(0x172923, 0.35);
      g.fillRoundedRect(rect.x + 10, rect.y + 14, rect.width, rect.height, 18);
      g.fillStyle(index % 2 === 0 ? 0x5b5949 : 0x4c5a50, 1);
      g.fillRoundedRect(rect.x, rect.y, rect.width, rect.height, 15);
      g.lineStyle(5, 0xb7a77b, 0.9);
      g.strokeRoundedRect(rect.x + 5, rect.y + 5, rect.width - 10, rect.height - 10, 11);
      g.fillStyle(0x273b34, 1);
      g.fillRoundedRect(rect.x + 18, rect.y + 18, rect.width - 36, rect.height - 36, 8);
    });

    // Trees around the village perimeter.
    for (let i = 0; i < 72; i += 1) {
      const x = (i * 251 + 35) % WORLD.width;
      const y = (i * 173 + 22) % WORLD.height;
      if (this.obstacles.some((o) => x > o.x - 25 && x < o.x + o.width + 25 && y > o.y - 25 && y < o.y + o.height + 25)) continue;
      if (Math.abs(y - 590) < 70 || Math.abs(x - 930) < 60) continue;
      this.drawTree(g, x, y, 0.72 + (i % 4) * 0.12);
    }

    g.lineStyle(3, 0xd1c49b, 0.18);
    g.strokeRect(12, 12, WORLD.width - 24, WORLD.height - 24);
    g.destroy();
  }

  private drawTree(g: Phaser.GameObjects.Graphics, x: number, y: number, scale: number) {
    g.fillStyle(0x111f1b, 0.38); g.fillEllipse(x + 5, y + 13, 48 * scale, 20 * scale);
    g.fillStyle(0x654b35, 1); g.fillRect(x - 4 * scale, y - 2 * scale, 8 * scale, 25 * scale);
    g.fillStyle(0x1b382e, 1); g.fillCircle(x, y - 9 * scale, 25 * scale);
    g.fillStyle(0x315c42, 1); g.fillCircle(x - 8 * scale, y - 17 * scale, 17 * scale);
    g.fillStyle(0x52754b, 0.9); g.fillCircle(x + 8 * scale, y - 18 * scale, 12 * scale);
  }

  private createPlaces() {
    const g = this.add.graphics();
    PLACES.forEach((place, index) => {
      g.fillStyle(0x111a18, 0.42); g.fillEllipse(place.x, place.y + 12, 74, 22);
      g.fillStyle(index === 4 ? 0x6b4937 : 0x6e5c46, 1);
      g.fillRoundedRect(place.x - 31, place.y - 28, 62, 48, 7);
      g.fillStyle(index === 4 ? 0x9c6a43 : 0xa78a60, 1);
      g.fillTriangle(place.x - 39, place.y - 25, place.x, place.y - 57, place.x + 39, place.y - 25);
      g.fillStyle(0x263d3b, 1); g.fillRect(place.x - 7, place.y - 4, 14, 24);
      g.fillStyle(0xd8c28c, 1); g.fillCircle(place.x, place.y - 41, 4);
    });
    g.destroy();

    PLACES.forEach((place) => {
      this.add.text(place.x, place.y + 37, place.title, {
        fontFamily: "Arial, sans-serif", fontSize: "13px", color: "#f2e7c7",
        stroke: "#17231e", strokeThickness: 4,
      }).setOrigin(0.5).setDepth(place.y + 40);
    });

    // A guide NPC near the central fountain.
    const npc = this.add.container(930, 510);
    npc.add([
      this.add.ellipse(0, 15, 27, 9, 0x101b18, 0.4),
      this.add.circle(0, 0, 12, 0xd0a76e),
      this.add.rectangle(0, 16, 19, 22, 0x527d87),
      this.add.circle(0, -4, 5, 0xe9c89b),
    ]);
    npc.setDepth(530);
    this.add.text(930, 540, "Émissaire", { fontSize: "12px", color: "#f1dfb8", stroke: "#17231e", strokeThickness: 4 }).setOrigin(0.5);

  }

  private createPlayer() {
    const shadow = this.add.ellipse(0, 16, 30, 12, 0x07110e, 0.55);
    const cloak = this.add.ellipse(0, 6, 24, 28, 0x3c8b83, 1);
    const body = this.add.rectangle(0, 9, 13, 23, 0x263e52, 1);
    const head = this.add.circle(0, -9, 8, 0xe3bd91, 1);
    const hood = this.add.arc(0, -12, 11, 190, 350, false, 0x8dbaa8, 1).setStrokeStyle(3, 0x8dbaa8);
    this.player = this.add.container(930, 665, [shadow, cloak, body, head, hood]).setDepth(665);
  }

  private moveAxis(dx: number, dy: number) {
    const nextX = Phaser.Math.Clamp(this.player.x + dx, 28, WORLD.width - 28);
    const nextY = Phaser.Math.Clamp(this.player.y + dy, 28, WORLD.height - 28);
    const bounds = { x: nextX - 10, y: nextY - 8, width: 20, height: 20 };
    const blocked = this.obstacles.some((o) =>
      bounds.x < o.x + o.width && bounds.x + bounds.width > o.x &&
      bounds.y < o.y + o.height && bounds.y + bounds.height > o.y
    );
    if (!blocked) this.player.setPosition(nextX, nextY);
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

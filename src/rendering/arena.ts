import Phaser from "phaser";
import type { ClassId } from "../content/classes/catalog";

export interface ArenaSummonView {
  instanceId: string;
  classId: ClassId;
  count: string;
  healthRatio: number;
  aggroPriority: number;
}

export interface ArenaViewState {
  heroClassId: ClassId;
  heroHealthRatio: number;
  enemyHealthRatio: number;
  enemyName: string;
  enemyLevel: number;
  attackCount: string;
  summons: ArenaSummonView[];
}

const INITIAL_VIEW: ArenaViewState = {
  heroClassId: "arcanist",
  heroHealthRatio: 1,
  enemyHealthRatio: 1,
  enemyName: "Entité hostile",
  enemyLevel: 1,
  attackCount: "0",
  summons: []
};

const CLASS_COLORS: Record<ClassId, number> = {
  arcanist: 0x9b6cff,
  technomancer: 0x53e6ee,
  guardian: 0xf2bd66
};

export function totalSummonCount(summons: readonly ArenaSummonView[]): string {
  return summons.reduce((total, summon) => {
    if (!/^[1-9]\\d*$/.test(summon.count)) throw new RangeError("Summon count must be a positive decimal integer");
    return total + BigInt(summon.count);
  }, 0n).toString();
}

function clampRatio(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

export class ArenaScene extends Phaser.Scene {
  private graphics?: Phaser.GameObjects.Graphics;
  private enemyLabel?: Phaser.GameObjects.Text;
  private attackLabel?: Phaser.GameObjects.Text;
  private summonCountLabels: Phaser.GameObjects.Text[] = [];
  private overflowLabel?: Phaser.GameObjects.Text;
  private viewState: ArenaViewState = INITIAL_VIEW;
  private lastAttackCount = "0";
  private attackPulseAt = -10000;

  constructor() {
    super("arena");
  }

  setViewState(state: ArenaViewState): void {
    this.viewState = {
      ...state,
      heroHealthRatio: clampRatio(state.heroHealthRatio),
      enemyHealthRatio: clampRatio(state.enemyHealthRatio),
      summons: state.summons.map(summon => ({ ...summon, healthRatio: clampRatio(summon.healthRatio) }))
    };
  }

  create(): void {
    this.graphics = this.add.graphics().setDepth(1);
    this.enemyLabel = this.add.text(270, 20, "", {
      fontFamily: "Arial, sans-serif",
      fontSize: "10px",
      color: "#f6dce9",
      backgroundColor: "#21152a",
      padding: { x: 6, y: 3 }
    }).setOrigin(0.5).setDepth(3);
    this.attackLabel = this.add.text(180, 192, "", {
      fontFamily: "Arial, sans-serif",
      fontSize: "9px",
      color: "#bfc9e8"
    }).setOrigin(0.5).setDepth(3);
    this.summonCountLabels = Array.from({ length: 4 }, () => this.add.text(0, 0, "", {
      fontFamily: "Arial, sans-serif",
      fontSize: "8px",
      color: "#ffffff",
      backgroundColor: "#11182a",
      padding: { x: 3, y: 1 }
    }).setOrigin(0.5).setDepth(4).setVisible(false));
    this.overflowLabel = this.add.text(180, 150, "", {
      fontFamily: "Arial, sans-serif",
      fontSize: "8px",
      color: "#d9d4f5",
      backgroundColor: "#0d1324",
      padding: { x: 5, y: 2 }
    }).setOrigin(0.5).setDepth(4).setVisible(false);
    this.drawArena(0);
  }

  update(time: number): void {
    this.drawArena(time);
  }

  private drawArena(time: number): void {
    const graphics = this.graphics;
    if (!graphics) return;
    const width = this.scale.width;
    const height = this.scale.height;
    const centerX = width / 2;
    const floorY = height / 2 + 20;
    const heroX = centerX - 78;
    const enemyX = centerX + 88;
    const bob = Math.sin(time / 330) * 2.2;
    const heroColor = CLASS_COLORS[this.viewState.heroClassId] ?? CLASS_COLORS.arcanist;

    if (this.viewState.attackCount !== this.lastAttackCount) {
      this.lastAttackCount = this.viewState.attackCount;
      this.attackPulseAt = time;
    }

    graphics.clear();
    this.drawFloor(graphics, centerX, floorY);
    this.drawSummons(graphics, heroX, floorY, time);
    this.drawHero(graphics, heroX, floorY - 5 + bob, heroColor, time);
    this.drawEnemy(graphics, enemyX, floorY - 10 - bob * 0.6, time);
    this.drawHealthBar(graphics, heroX - 30, floorY + 47, 60, this.viewState.heroHealthRatio, heroColor);
    this.drawHealthBar(graphics, enemyX - 30, floorY + 47, 60, this.viewState.enemyHealthRatio, 0xf078a8);

    const pulseAge = time - this.attackPulseAt;
    if (pulseAge >= 0 && pulseAge < 220) {
      const alpha = 1 - pulseAge / 220;
      graphics.lineStyle(3, 0xead8ff, alpha);
      graphics.lineBetween(heroX + 24, floorY - 22, enemyX - 24, floorY - 22);
      graphics.fillStyle(0x9b6cff, alpha * 0.8);
      graphics.fillCircle((heroX + enemyX) / 2, floorY - 22, 5 + pulseAge / 24);
    }

    this.enemyLabel?.setPosition(enemyX, 18);
    this.enemyLabel?.setText(this.viewState.enemyName + " · Niv. " + this.viewState.enemyLevel);
    this.attackLabel?.setText("FRAPPES " + this.viewState.attackCount + "   ·   UNITÉS " + totalSummonCount(this.viewState.summons) + "   ·   GROUPES " + this.viewState.summons.length);
  }

  private drawFloor(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    g.fillStyle(0x11182a, 0.95);
    g.fillPoints([
      new Phaser.Geom.Point(x, y - 78),
      new Phaser.Geom.Point(x + 164, y),
      new Phaser.Geom.Point(x, y + 78),
      new Phaser.Geom.Point(x - 164, y)
    ], true);
    g.lineStyle(1, 0x35415e, 0.7);
    g.strokePoints([
      new Phaser.Geom.Point(x, y - 78),
      new Phaser.Geom.Point(x + 164, y),
      new Phaser.Geom.Point(x, y + 78),
      new Phaser.Geom.Point(x - 164, y)
    ], true);
    for (let i = -3; i <= 3; i += 1) {
      const offset = i * 41;
      g.lineBetween(x + offset, y - 78 + Math.abs(i) * 19.5, x + offset, y + 78 - Math.abs(i) * 19.5);
      g.lineBetween(x - 164 + Math.abs(i) * 41, y + i * 19.5, x + 164 - Math.abs(i) * 41, y + i * 19.5);
    }
    g.fillStyle(0x69769b, 0.08);
    g.fillEllipse(x, y + 7, 236, 48);
  }

  private drawHero(g: Phaser.GameObjects.Graphics, x: number, y: number, color: number, time: number): void {
    const glow = 0.12 + (Math.sin(time / 420) + 1) * 0.04;
    g.fillStyle(color, glow);
    g.fillCircle(x, y - 13, 35);
    g.fillStyle(0x050914, 0.55);
    g.fillEllipse(x, y + 22, 42, 13);
    g.fillStyle(0x202c48, 1);
    g.fillPoints([
      new Phaser.Geom.Point(x - 14, y - 2),
      new Phaser.Geom.Point(x + 14, y - 2),
      new Phaser.Geom.Point(x + 10, y + 18),
      new Phaser.Geom.Point(x - 10, y + 18)
    ], true);
    g.fillStyle(color, 1);
    g.fillPoints([
      new Phaser.Geom.Point(x - 15, y - 5),
      new Phaser.Geom.Point(x, y - 13),
      new Phaser.Geom.Point(x + 15, y - 5),
      new Phaser.Geom.Point(x + 10, y + 13),
      new Phaser.Geom.Point(x - 10, y + 13)
    ], true);
    g.lineStyle(4, 0xc5c8dc, 0.9);
    g.lineBetween(x - 12, y - 3, x - 20, y + 10);
    g.lineBetween(x + 12, y - 3, x + 20, y + 10);
    g.lineStyle(5, 0x252b42, 1);
    g.lineBetween(x - 6, y + 14, x - 10, y + 27);
    g.lineBetween(x + 6, y + 14, x + 10, y + 27);
    g.fillStyle(0xe4d8ff, 1);
    g.fillCircle(x, y - 24, 9);
    g.lineStyle(2, color, 1);
    g.strokeCircle(x, y - 24, 12);
    g.fillStyle(0x0d1324, 1);
    g.fillPoints([
      new Phaser.Geom.Point(x - 11, y - 29),
      new Phaser.Geom.Point(x, y - 43),
      new Phaser.Geom.Point(x + 11, y - 29)
    ], true);
  }

  private drawEnemy(g: Phaser.GameObjects.Graphics, x: number, y: number, time: number): void {
    const glow = 0.12 + (Math.sin(time / 280) + 1) * 0.05;
    g.fillStyle(0xf078a8, glow);
    g.fillCircle(x, y - 8, 39);
    g.fillStyle(0x080a16, 0.55);
    g.fillEllipse(x, y + 25, 50, 15);
    g.fillStyle(0x632d55, 1);
    g.fillPoints([
      new Phaser.Geom.Point(x - 18, y - 8),
      new Phaser.Geom.Point(x, y - 19),
      new Phaser.Geom.Point(x + 18, y - 8),
      new Phaser.Geom.Point(x + 13, y + 18),
      new Phaser.Geom.Point(x - 13, y + 18)
    ], true);
    g.fillStyle(0xc64e87, 1);
    g.fillCircle(x, y - 27, 13);
    g.fillStyle(0xffc2dd, 1);
    g.fillCircle(x - 5, y - 28, 2.5);
    g.fillCircle(x + 5, y - 28, 2.5);
    g.lineStyle(4, 0x8e3c70, 1);
    g.lineBetween(x - 15, y - 4, x - 26, y + 10);
    g.lineBetween(x + 15, y - 4, x + 26, y + 10);
    g.lineStyle(3, 0xff8dbb, 0.8);
    g.lineBetween(x - 8, y - 39, x - 14, y - 51);
    g.lineBetween(x + 8, y - 39, x + 14, y - 51);
  }

  private drawSummons(g: Phaser.GameObjects.Graphics, heroX: number, floorY: number, time: number): void {
    const visibleGroups = this.viewState.summons.slice(0, 4);
    this.summonCountLabels.forEach((label, index) => {
      const summon = visibleGroups[index];
      if (!summon) {
        label.setVisible(false);
        return;
      }
      const x = heroX - 28 + (index % 2) * 36;
      const y = floorY - 27 - Math.floor(index / 2) * 29 + Math.sin(time / 260 + index) * 2;
      label.setPosition(x + 16, y - 12).setText("×" + summon.count).setVisible(true);
    });
    if (this.viewState.summons.length > 4) {
      this.overflowLabel?.setText("+" + (this.viewState.summons.length - 4) + " groupes").setVisible(true);
    } else {
      this.overflowLabel?.setVisible(false);
    }
    visibleGroups.forEach((summon, index) => {
      const x = heroX - 28 + (index % 2) * 36;
      const y = floorY - 27 - Math.floor(index / 2) * 29 + Math.sin(time / 260 + index) * 2;
      const color = CLASS_COLORS[summon.classId] ?? 0x9b6cff;
      const isGuard = summon.aggroPriority > 0;
      g.fillStyle(color, 0.16);
      g.fillCircle(x, y, isGuard ? 18 : 14);
      g.fillStyle(isGuard ? 0x34415d : 0x202b43, 1);
      if (summon.classId === "technomancer") {
        g.fillPoints([
          new Phaser.Geom.Point(x, y - 10),
          new Phaser.Geom.Point(x + 12, y),
          new Phaser.Geom.Point(x, y + 10),
          new Phaser.Geom.Point(x - 12, y)
        ], true);
        g.fillStyle(color, 1);
        g.fillCircle(x, y, 4);
      } else {
        g.fillCircle(x, y, isGuard ? 11 : 9);
        g.lineStyle(2, color, 0.95);
        g.strokeCircle(x, y, isGuard ? 14 : 12);
      }
      g.fillStyle(0x070b16, 0.8);
      g.fillRect(x - 12, y + 15, 24, 3);
      g.fillStyle(color, 1);
      g.fillRect(x - 12, y + 15, 24 * summon.healthRatio, 3);
    });
    if (this.viewState.summons.length > 4) {
      g.fillStyle(0x0d1324, 0.9);
      g.fillRoundedRect(heroX - 26, floorY - 6, 52, 16, 5);
      g.lineStyle(1, 0x7e8ba8, 0.6);
      g.strokeRoundedRect(heroX - 26, floorY - 6, 52, 16, 5);
    }
  }

  private drawHealthBar(g: Phaser.GameObjects.Graphics, x: number, y: number, width: number, ratio: number, color: number): void {
    g.fillStyle(0x080b16, 0.9);
    g.fillRoundedRect(x, y, width, 5, 2);
    g.fillStyle(color, 1);
    g.fillRoundedRect(x, y, width * clampRatio(ratio), 5, 2);
  }
}

export function updateArena(game: Phaser.Game, state: ArenaViewState): void {
  const scene = game.scene.getScene("arena") as ArenaScene | undefined;
  scene?.setViewState(state);
}

export function createArena(parent: HTMLElement): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent,
    width: 360,
    height: 210,
    transparent: true,
    backgroundColor: "#090e1b",
    scene: [ArenaScene],
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true, pixelArt: false, roundPixels: true }
  });
}

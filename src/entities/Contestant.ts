import Phaser from 'phaser';
import { type CharacterDef, STYLE_COLOR, TEMPER } from '../data/characters';
import type { PropDef } from '../data/jokes';
import { makeCharTexture } from '../render/charTexture';
import { toScreen, type Pt } from '../systems/iso';
import { FONT } from '../layout';

export class Contestant {
  scene: Phaser.Scene;
  def: CharacterDef;
  isPlayer: boolean;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Ellipse;
  label: Phaser.GameObjects.Text;
  bar: Phaser.GameObjects.Graphics;
  holdIcon: Phaser.GameObjects.Text;
  tellIcon: Phaser.GameObjects.Text;
  marker?: Phaser.GameObjects.Triangle;
  bubble?: Phaser.GameObjects.Container;
  bubbleTimer?: Phaser.Time.TimerEvent;

  tx = 0;
  ty = 0;
  dest: Pt | null = null;
  meter = 0;
  warnings = 0;
  alive = true;
  busy = false;
  moving = false;
  laughing = false;
  cooldown = 0;
  wander = 0;
  holding: PropDef | null = null;
  weakKnown = false;
  strongKnown = false;
  hidden = false;
  laughsCaused = 0;
  isGuest = false;
  customShort?: string;
  grudge: Contestant | null = null;
  private texKey: string;
  private bubbleHalf = 0;
  private bubbleH = 0;
  private mood: 'flat' | 'smile' | 'laugh' = 'flat';
  private walkTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, def: CharacterDef, isPlayer: boolean, tx: number, ty: number) {
    this.scene = scene;
    this.def = def;
    this.isPlayer = isPlayer;
    this.texKey = `ch-${def.id}`;
    makeCharTexture(scene, `${this.texKey}-flat`, def.look, 'flat');
    makeCharTexture(scene, `${this.texKey}-smile`, def.look, 'smile');
    makeCharTexture(scene, `${this.texKey}-laugh`, def.look, 'laugh');

    const shadow = scene.add.ellipse(0, 0, 34, 12, 0x000000, 0.35);
    this.ring = scene.add.ellipse(0, 0, 44, 18).setStrokeStyle(2.5, isPlayer ? 0x00e5ff : 0xffd166).setVisible(isPlayer);
    this.sprite = scene.add.image(0, 2, `${this.texKey}-flat`).setOrigin(0.5, 1).setScale(0.45, 0.45 * def.look.height);
    // area di tocco generosa: si tocca col dito, non col mouse
    this.sprite.setInteractive(new Phaser.Geom.Rectangle(-24, -10, 144, 190), Phaser.Geom.Rectangle.Contains);
    this.sprite.setData('contestant', this);

    const top = -this.sprite.displayHeight - 4;
    this.label = scene.add
      .text(0, top - 10, isPlayer ? 'TU' : def.name.split(' ')[0], {
        fontFamily: FONT,
        fontSize: '13px',
        fontStyle: 'bold',
        color: isPlayer ? '#7ff6ff' : '#ffffff',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 1)
      .setResolution(2);
    this.bar = scene.add.graphics();
    this.bar.y = top - 6;
    this.holdIcon = scene.add.text(16, -40, '', { fontSize: '16px' }).setOrigin(0.5).setResolution(2);
    this.tellIcon = scene.add.text(-18, top + 12, '', { fontSize: '14px' }).setOrigin(0.5).setResolution(2);

    const parts: Phaser.GameObjects.GameObject[] = [shadow, this.ring, this.sprite, this.label, this.bar, this.holdIcon, this.tellIcon];
    if (isPlayer) {
      this.marker = scene.add.triangle(0, top - 26, 0, 0, 12, 0, 6, 9, 0x00e5ff);
      parts.push(this.marker);
      scene.tweens.add({ targets: this.marker, y: top - 31, yoyo: true, repeat: -1, duration: 500 });
    }
    this.container = scene.add.container(0, 0, parts);
    this.setTile(tx, ty);
    this.drawBar();
  }

  get short() {
    return this.customShort ?? this.def.name.split(' ')[0];
  }
  get who() {
    return { id: this.def.id, short: this.short, def: this.def };
  }
  get pos(): Pt {
    return { tx: this.tx, ty: this.ty };
  }
  get styleColor() {
    return STYLE_COLOR[this.def.style];
  }
  get temper() {
    return TEMPER[this.def.temper];
  }

  setTile(tx: number, ty: number) {
    this.tx = tx;
    this.ty = ty;
    const s = toScreen(tx, ty);
    this.container.setPosition(s.x, s.y);
    this.syncDepth();
  }

  syncDepth() {
    this.container.setDepth(this.container.y + 1);
    if (this.bubble) {
      const h = this.bubbleHalf;
      this.bubble.setPosition(
        Phaser.Math.Clamp(this.container.x, h + 90, 1220 - h),
        Math.max(this.bubbleH + 4, this.container.y - this.sprite.displayHeight - 22),
      );
    }
  }

  walk(path: Pt[], stepMs: number, onDone?: () => void) {
    this.walkTween?.stop();
    if (!path.length) {
      this.moving = false;
      this.dest = null;
      onDone?.();
      return;
    }
    this.moving = true;
    this.dest = path[path.length - 1];
    let i = 0;
    const step = () => {
      if (!this.container.active) return;
      if (i >= path.length) {
        this.moving = false;
        this.dest = null;
        onDone?.();
        return;
      }
      const p = path[i++];
      const s = toScreen(p.tx, p.ty);
      this.sprite.setFlipX(s.x < this.container.x);
      this.walkTween = this.scene.tweens.add({
        targets: this.container,
        x: s.x,
        y: s.y,
        duration: stepMs,
        onUpdate: () => this.syncDepth(),
        onComplete: () => {
          this.tx = p.tx;
          this.ty = p.ty;
          step();
        },
      });
      // piccolo saltello
      this.scene.tweens.add({ targets: this.sprite, y: -1, yoyo: true, duration: stepMs / 2 });
    };
    step();
  }

  stop() {
    this.walkTween?.stop();
    this.moving = false;
    this.dest = null;
  }

  face(other: Contestant) {
    this.sprite.setFlipX(other.container.x < this.container.x);
  }

  setMood(m: 'flat' | 'smile' | 'laugh') {
    if (m === this.mood) return;
    this.mood = m;
    this.sprite.setTexture(`${this.texKey}-${m}`);
  }

  say(text: string, ms: number, color = 0xffffff) {
    this.clearBubble();
    const maxW = 300;
    const t = this.scene.add
      .text(0, 0, text, {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#1b1b1b',
        wordWrap: { width: maxW - 16 },
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setResolution(2);
    const w = Math.min(maxW, t.width + 16);
    const h = t.height + 10;
    const bg = this.scene.add.graphics();
    bg.fillStyle(color, 0.96);
    bg.lineStyle(2, this.isPlayer ? 0x00b4d8 : this.styleColor);
    bg.fillRoundedRect(-w / 2, -h, w, h, 8);
    bg.strokeRoundedRect(-w / 2, -h, w, h, 8);
    bg.fillTriangle(-6, 0, 6, 0, 0, 8);
    t.setY(-5);
    this.bubble = this.scene.add.container(0, 0, [bg, t]).setDepth(9000 + this.container.y);
    this.bubbleHalf = w / 2 + 4;
    this.bubbleH = h;
    this.syncDepth();
    this.bubble.setScale(0.6);
    this.scene.tweens.add({ targets: this.bubble, scale: 1, duration: 140, ease: 'Back.Out' });
    this.bubbleTimer = this.scene.time.delayedCall(ms, () => this.clearBubble());
  }

  clearBubble() {
    this.bubbleTimer?.remove();
    this.bubbleTimer = undefined;
    this.bubble?.destroy();
    this.bubble = undefined;
  }

  drawBar() {
    const g = this.bar;
    g.clear();
    if (this.isGuest) return;
    const w = 34;
    g.fillStyle(0x000000, 0.6);
    g.fillRoundedRect(-w / 2 - 1, -1, w + 2, 6, 2);
    const v = Phaser.Math.Clamp(this.meter / 100, 0, 1);
    const col = v < 0.5 ? 0x80ed99 : v < 0.8 ? 0xffd166 : 0xef476f;
    g.fillStyle(col);
    g.fillRoundedRect(-w / 2, 0, Math.max(1, w * v), 4, 2);
    for (let i = 0; i < this.warnings; i++) {
      g.fillStyle(0xffd60a);
      g.fillRect(w / 2 + 3 + i * 6, -2, 4, 7);
    }
  }

  refresh() {
    this.drawBar();
    this.holdIcon.setText(this.holding ? this.holding.icon : '');
    if (this.laughing) return;
    if (this.meter > 72) {
      this.setMood('smile');
      this.tellIcon.setText('😬');
    } else {
      this.setMood('flat');
      this.tellIcon.setText('');
    }
  }

  destroy() {
    this.clearBubble();
    this.walkTween?.stop();
    this.container.destroy();
  }
}

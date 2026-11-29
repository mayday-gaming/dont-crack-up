import Phaser from 'phaser';
import { type CharacterDef, type Look, type Style, STYLE_COLOR, TEMPER } from '../data/characters';
import type { Seat } from '../render/room';
import type { PropDef } from '../data/jokes';
import { CHAR_H, makeCharTexture } from '../render/charTexture';
import { propKey } from '../render/icons';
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
  holdIcon: Phaser.GameObjects.Image;
  blush: Phaser.GameObjects.Graphics;
  sweat: Phaser.GameObjects.Image;
  alert: Phaser.GameObjects.Image;
  /** posizione della faccia nel container (per rossore, lacrime...) */
  faceX = 0;
  faceY = -40;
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
  /** punti deboli già scoperti (per il giocatore, che può averne più di uno) */
  knownWeak = new Set<Style>();
  /** da quanto è occupato (rete di sicurezza contro gli stati bloccati) */
  busyT = 0;
  customShort?: string;
  grudge: Contestant | null = null;
  seat: Seat | null = null;
  /** fine del bonus travestimento (secondi di gioco) */
  costumeUntil = 0;
  private texKey: string;
  private texVer = 0;
  private bubbleHalf = 0;
  private bubbleH = 0;
  private mood: 'flat' | 'smile' | 'laugh' = 'flat';
  private walkTween?: Phaser.Tweens.Tween;

  constructor(scene: Phaser.Scene, def: CharacterDef, isPlayer: boolean, tx: number, ty: number) {
    this.scene = scene;
    this.def = def;
    this.isPlayer = isPlayer;
    this.texKey = `ch-${def.id}`;
    const a = makeCharTexture(scene, `${this.texKey}-flat`, def.look, 'flat');
    makeCharTexture(scene, `${this.texKey}-smile`, def.look, 'smile');
    makeCharTexture(scene, `${this.texKey}-laugh`, def.look, 'laugh');

    const shadow = scene.add.ellipse(0, 0, 34, 12, 0x000000, 0.35);
    this.ring = scene.add.ellipse(0, 0, 44, 18).setStrokeStyle(2.5, isPlayer ? 0x00e5ff : 0xffd166).setVisible(isPlayer);
    this.sprite = scene.add.image(0, 2, `${this.texKey}-flat`).setOrigin(0.5, 1).setScale(0.45, 0.45 * def.look.height);
    // area di tocco generosa: si tocca col dito, non col mouse
    this.sprite.setInteractive(new Phaser.Geom.Rectangle(-24, 20, 144, 210), Phaser.Geom.Rectangle.Contains);
    this.sprite.setData('contestant', this);

    const top = -CHAR_H * 0.9 * def.look.height - 4;
    // da coordinate della texture (48×84 logici) a coordinate del container
    const sx = 0.9;
    const sy = 0.9 * def.look.height;
    this.faceX = (a.fx - 24) * sx;
    this.faceY = 2 + (a.fy - 84) * sy;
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
    this.holdIcon = scene.add.image(19, -26, '__DEFAULT').setScale(0.42).setVisible(false);
    // reazioni visibili: rossore, sudore, segnale d'attacco
    this.blush = scene.add.graphics();
    this.blush.fillStyle(0xff5d8f, 0.55);
    this.blush.fillEllipse(this.faceX - 8, this.faceY + 4, 7, 4);
    this.blush.fillEllipse(this.faceX + 8, this.faceY + 4, 7, 4);
    this.blush.setVisible(false);
    this.sweat = scene.add.image(this.faceX + 13, this.faceY - 8, 'ic-sweat').setScale(0.5).setVisible(false);
    this.alert = scene.add.image(0, top - 30, 'ic-alert').setScale(0.55).setVisible(false);
    scene.tweens.add({ targets: this.alert, y: top - 35, yoyo: true, repeat: -1, duration: 260 });
    scene.tweens.add({ targets: this.sweat, y: this.faceY - 4, yoyo: true, repeat: -1, duration: 420 });

    const parts: Phaser.GameObjects.GameObject[] = [
      shadow,
      this.ring,
      this.sprite,
      this.blush,
      this.sweat,
      this.label,
      this.bar,
      this.holdIcon,
      this.alert,
    ];
    if (isPlayer) {
      this.marker = scene.add.triangle(0, top - 26, 0, 0, 12, 0, 6, 9, 0x00e5ff);
      parts.push(this.marker);
      scene.tweens.add({ targets: this.marker, y: top - 31, yoyo: true, repeat: -1, duration: 500 });
    }
    this.container = scene.add.container(0, 0, parts);
    this.setTile(tx, ty);
    this.drawBar();
  }

  /** altezza del personaggio senza lo spazio extra della texture */
  get headH() {
    return CHAR_H * 0.9 * this.def.look.height;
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
    this.container.setDepth(this.seat ? toScreen(this.seat.tx, this.seat.ty).y + 15 : this.container.y + 1);
    if (this.bubble) {
      const h = this.bubbleHalf;
      this.bubble.setPosition(
        Phaser.Math.Clamp(this.container.x, h + 90, 1220 - h),
        Math.max(this.bubbleH + 4, this.container.y - this.headH - 22),
      );
    }
  }

  walk(path: Pt[], stepMs: number, onDone?: () => void) {
    this.standUp();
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

  /** Si siede: resta sulla casella del mobile, un po' più in alto e più basso. */
  sit(seat: Seat) {
    this.stop();
    this.standUp();
    seat.by = this;
    this.seat = seat;
    this.tx = seat.tx;
    this.ty = seat.ty;
    const s = toScreen(seat.tx, seat.ty);
    this.scene.tweens.add({
      targets: this.container,
      x: s.x,
      y: s.y - seat.h + 6,
      duration: 220,
      onUpdate: () => this.syncDepth(),
    });
    this.sprite.setScale(0.45, 0.45 * this.def.look.height * 0.86);
    this.syncDepth();
  }

  standUp() {
    if (!this.seat) return;
    this.seat.by = null;
    this.seat = null;
    this.sprite.setScale(0.45, 0.45 * this.def.look.height);
    const s = toScreen(this.tx, this.ty);
    this.container.setPosition(s.x, s.y);
    this.syncDepth();
  }

  /** Cambia aspetto (travestimento): rigenera le texture e i dettagli sulla faccia. */
  restyle(look: Look) {
    this.def.look = look;
    // texture con un nome nuovo: chi mostrava quella vecchia (il ritratto nella
    // scheda, la sfida di sguardi) non si ritrova con una texture cancellata
    const old = this.texKey;
    this.texKey = `ch-${this.def.id}-v${++this.texVer}`;
    const a = makeCharTexture(this.scene, `${this.texKey}-flat`, look, 'flat');
    makeCharTexture(this.scene, `${this.texKey}-smile`, look, 'smile');
    makeCharTexture(this.scene, `${this.texKey}-laugh`, look, 'laugh');
    this.sprite.setTexture(`${this.texKey}-${this.mood}`);
    const tm = this.scene.textures;
    this.scene.time.delayedCall(20000, () => {
      for (const m of ['flat', 'smile', 'laugh']) if (tm.exists(`${old}-${m}`)) tm.remove(`${old}-${m}`);
    });
    const sy = 0.9 * look.height;
    this.faceX = (a.fx - 24) * 0.9;
    this.faceY = 2 + (a.fy - 84) * sy;
    this.blush.clear();
    this.blush.fillStyle(0xff5d8f, 0.55);
    this.blush.fillEllipse(this.faceX - 8, this.faceY + 4, 7, 4);
    this.blush.fillEllipse(this.faceX + 8, this.faceY + 4, 7, 4);
    this.sweat.setPosition(this.faceX + 13, this.faceY - 8);
    // nuvola di fumo del cambio
    for (let i = 0; i < 8; i++) {
      const p = this.scene.add.circle(0, -30, 6 + Math.random() * 6, 0xffffff, 0.85);
      this.container.add(p);
      const ang = (i / 8) * Math.PI * 2;
      this.scene.tweens.add({
        targets: p,
        x: Math.cos(ang) * 26,
        y: -30 + Math.sin(ang) * 20,
        alpha: 0,
        scale: 1.6,
        duration: 500,
        onComplete: () => p.destroy(),
      });
    }
  }

  refresh() {
    this.drawBar();
    if (this.holding) this.holdIcon.setTexture(propKey(this.holding.id)).setVisible(true);
    else this.holdIcon.setVisible(false);
    if (this.laughing) {
      this.blush.setVisible(true);
      this.sweat.setVisible(false);
      return;
    }
    // tre stadi: serio, trattiene (guance rosse), sta per crollare (sudore e sorriso)
    this.blush.setVisible(this.meter > 45);
    this.sweat.setVisible(this.meter > 72);
    this.setMood(this.meter > 72 ? 'smile' : 'flat');
  }

  setAlert(on: boolean) {
    this.alert.setVisible(on);
  }

  /** Lacrime che schizzano mentre ride. */
  tears() {
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const t = this.scene.add.image(this.faceX + side * 6, this.faceY, 'ic-tear').setScale(0.55);
      this.container.add(t);
      this.scene.tweens.add({
        targets: t,
        x: this.faceX + side * (14 + Math.random() * 10),
        y: this.faceY + 10 + Math.random() * 14,
        alpha: 0,
        delay: i * 180,
        duration: 650,
        ease: 'Quad.In',
        onComplete: () => t.destroy(),
      });
    }
  }

  destroy() {
    if (this.seat) this.seat.by = null;
    this.clearBubble();
    this.walkTween?.stop();
    this.container.destroy();
  }
}

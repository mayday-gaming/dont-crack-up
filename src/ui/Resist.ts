import Phaser from 'phaser';
import { FONT, FONT_BOLD, H, PANEL_Y, W } from '../layout';

export interface ResistResult {
  factor: number;
  label: string;
}

/** Divide una battuta in preparazione + finale, per raccontarla in due tempi. */
export function splitJoke(text: string): [string, string] {
  const t = text.replace(/\*/g, '').trim();
  // ultima pausa forte prima della fine: ? ! . : …
  const re = /[?!.:…»]\s+(?=\S)/g;
  let cut = -1;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) if (m.index < t.length - 4) cut = m.index + 1;
  if (cut < 8) return ['', t];
  return [t.slice(0, cut).trim(), t.slice(cut).trim()];
}

/**
 * Prima ti racconta la battuta (grande, in due tempi), poi parte il
 * minigioco: tocca quando la lancetta è sul verde.
 */
export class Resist {
  active = false;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private zone: Phaser.GameObjects.Rectangle;
  private zoneCore: Phaser.GameObjects.Rectangle;
  private needle: Phaser.GameObjects.Rectangle;
  private track: Phaser.GameObjects.Rectangle;
  private timeBar: Phaser.GameObjects.Rectangle;
  private title: Phaser.GameObjects.Text;
  private setup: Phaser.GameObjects.Text;
  private punch: Phaser.GameObjects.Text;
  private btn: Phaser.GameObjects.Rectangle;
  private btnT: Phaser.GameObjects.Text;
  private result: Phaser.GameObjects.Text;
  private phase: 'read' | 'hold' = 'read';
  private readLeft = 0;
  private punchAt = 0;
  private t = 0;
  private dur = 2.6;
  private speed = 3;
  private zc = 0.5;
  private zw = 0.2;
  private done?: (r: ResistResult) => void;
  private readonly BW = 480;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const ph = H - PANEL_Y;
    const BW = this.BW;
    const bg = scene.add.rectangle(0, 0, W, ph, 0x2a0f1c, 1).setOrigin(0).setStrokeStyle(4, 0xef476f);
    bg.setInteractive();
    bg.on('pointerdown', () => this.press());
    this.title = scene.add
      .text(16, 12, '', { fontFamily: FONT_BOLD, fontSize: '17px', color: '#ffd166' })
      .setResolution(2);
    this.setup = scene.add
      .text(16, 44, '', { fontFamily: FONT, fontSize: '19px', color: '#e8e8e8', wordWrap: { width: W - 32 }, lineSpacing: 2 })
      .setResolution(2);
    this.punch = scene.add
      .text(16, 80, '', { fontFamily: FONT_BOLD, fontSize: '21px', color: '#ffffff', wordWrap: { width: W - 32 }, lineSpacing: 2 })
      .setResolution(2);
    const ty = 222;
    this.track = scene.add.rectangle(W / 2, ty, BW, 40, 0x3a2e4d).setStrokeStyle(2, 0x8f6aa8);
    this.zone = scene.add.rectangle(W / 2, ty, BW, 40, 0x52b788, 0.65);
    this.zoneCore = scene.add.rectangle(W / 2, ty, BW, 40, 0x80ed99, 1);
    this.needle = scene.add.rectangle(W / 2, ty, 8, 58, 0xffffff).setStrokeStyle(2, 0x000000);
    this.timeBar = scene.add.rectangle(W / 2 - BW / 2, ty + 32, BW, 5, 0xef476f).setOrigin(0, 0.5);
    this.btn = scene.add.rectangle(W / 2, 306, BW, 80, 0x4a2a38).setStrokeStyle(3, 0xffffff, 0.5);
    this.btnT = scene.add
      .text(W / 2, 306, '', { fontFamily: FONT_BOLD, fontSize: '30px', color: '#ffffff' })
      .setOrigin(0.5)
      .setResolution(2);
    this.result = scene.add
      .text(W / 2, 306, '', { fontFamily: FONT_BOLD, fontSize: '32px', color: '#ffffff', stroke: '#000', strokeThickness: 6 })
      .setOrigin(0.5)
      .setResolution(2);
    this.root = scene.add
      .container(0, PANEL_Y, [
        bg,
        this.title,
        this.setup,
        this.punch,
        this.track,
        this.zone,
        this.zoneCore,
        this.needle,
        this.timeBar,
        this.btn,
        this.btnT,
        this.result,
      ])
      .setDepth(30000)
      .setVisible(false);
    scene.input.keyboard?.on('keydown-SPACE', () => this.press());
  }

  start(attacker: string, text: string, pressure: number, onDone: (r: ResistResult) => void) {
    this.active = true;
    this.done = onDone;
    this.t = 0;
    this.phase = 'read';
    const [a, b] = splitJoke(text);
    this.title.setText(`⚠️ ${attacker} ci prova con te:`);
    this.setup.setText(a);
    this.punch.setText(b).setAlpha(a ? 0 : 1);
    this.punch.setY(a ? 44 + this.setup.height + 8 : 44);
    // tempo per leggere: prima la preparazione, poi la battuta finale
    this.punchAt = a ? Math.min(2.4, 0.6 + a.length * 0.035) : 0;
    this.readLeft = this.punchAt + Math.min(2.6, 0.9 + b.length * 0.03);
    this.speed = 2.1 + pressure * 2 + Math.random() * 0.4;
    this.zw = Phaser.Math.Clamp(0.26 - pressure * 0.1, 0.15, 0.26);
    this.zc = Phaser.Math.FloatBetween(0.22, 0.78);
    this.zone.setScale(this.zw * 2, 1).setX(W / 2 + (this.zc - 0.5) * this.BW);
    this.zoneCore.setScale(this.zw, 1).setX(W / 2 + (this.zc - 0.5) * this.BW);
    this.setBarVisible(false);
    this.btn.setFillStyle(0x4a2a38).setStrokeStyle(3, 0xffffff, 0.4);
    this.btnT.setText('…ascolta…').setVisible(true).setAlpha(0.7);
    this.result.setText('');
    this.root.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 120 });
  }

  private setBarVisible(v: boolean) {
    for (const o of [this.track, this.zone, this.zoneCore, this.needle, this.timeBar]) o.setVisible(v);
  }

  private pos() {
    return (Math.sin(this.t * this.speed - Math.PI / 2) + 1) / 2;
  }

  update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    if (this.phase === 'read') {
      if (this.punch.alpha === 0 && this.t >= this.punchAt) {
        this.punch.setAlpha(0.01);
        this.scene.tweens.add({ targets: this.punch, alpha: 1, duration: 200 });
      }
      if (this.t >= this.readLeft) {
        this.phase = 'hold';
        this.t = 0;
        this.setBarVisible(true);
        this.btn.setFillStyle(0xef476f).setStrokeStyle(4, 0xffffff, 1);
        this.btnT.setText('😐 TRATTIENI!').setAlpha(1);
        this.scene.tweens.add({ targets: this.btn, scaleX: 1.03, scaleY: 1.08, yoyo: true, duration: 120 });
      }
      return;
    }
    this.needle.setX(W / 2 + (this.pos() - 0.5) * this.BW);
    this.timeBar.scaleX = Math.max(0.001, 1 - this.t / this.dur);
    if (this.t >= this.dur) this.finish({ factor: 1, label: '😂 Troppo tardi!' });
  }

  press() {
    if (!this.active || this.phase !== 'hold') return;
    const d = Math.abs(this.pos() - this.zc);
    if (d <= this.zw / 2) this.finish({ factor: 0.15, label: '😐 Impassibile!' });
    else if (d <= this.zw) this.finish({ factor: 0.55, label: '😬 Per un pelo...' });
    else this.finish({ factor: 1, label: '😄 Ti è scappato!' });
  }

  private finish(r: ResistResult) {
    if (!this.active) return;
    this.active = false;
    this.result.setText(r.label);
    this.btnT.setVisible(false);
    this.scene.time.delayedCall(800, () => {
      if (!this.active) this.root.setVisible(false);
    });
    const cb = this.done;
    this.done = undefined;
    cb?.(r);
  }
}

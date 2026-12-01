import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { FONT, FONT_BOLD, H, PANEL_Y, TAP, W } from '../layout';
import { splitJoke } from './Resist';

export interface DeliveryResult {
  mult: number;
  label: string;
  perfect: boolean;
}

/**
 * Il tempo comico: dici la preparazione, poi un cerchio si stringe sul
 * bersaglio. Tocca quando combaciano per sganciare la battuta finale.
 */
export class Delivery {
  active = false;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private title: Phaser.GameObjects.Text;
  private setup: Phaser.GameObjects.Text;
  private punch: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  private ring: Phaser.GameObjects.Arc;
  private closing: Phaser.GameObjects.Arc;
  private now: Phaser.GameObjects.Text;
  private result: Phaser.GameObjects.Text;
  private phase: 'read' | 'aim' = 'read';
  private t = 0;
  private readLeft = 0;
  private aimDur = 1.3;
  private ticks = 0;
  private done?: (r: DeliveryResult) => void;
  private readonly R = 44;
  private readonly R0 = 150;
  private readonly CX = W / 2;
  private readonly CY = 250;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const ph = H - PANEL_Y;
    const bg = scene.add.rectangle(0, 0, W, ph, 0x10202a, 1).setOrigin(0).setStrokeStyle(4, 0x56cfe1);
    bg.setInteractive();
    bg.on('pointerdown', () => this.press());
    this.title = this.txt(16, 12, '', 17, '#56cfe1', true);
    this.setup = this.txt(16, 42, '', 19, '#ffffff').setWordWrapWidth(W - 32).setLineSpacing(2).setMaxLines(4);
    this.punch = this.txt(16, 42, '', 21, '#ffd166', true).setWordWrapWidth(W - 32).setLineSpacing(2).setMaxLines(4);
    this.hint = this.txt(W / 2, 152, '', 16, '#bbbbbb').setOrigin(0.5);
    this.ring = scene.add.circle(this.CX, this.CY, this.R).setStrokeStyle(6, 0xffd166);
    const ringFill = scene.add.circle(this.CX, this.CY, this.R, 0xffd166, 0.12);
    this.closing = scene.add.circle(this.CX, this.CY, this.R0).setStrokeStyle(4, 0x56cfe1);
    this.now = this.txt(this.CX, this.CY, 'ORA', 26, '#ffd166', true).setOrigin(0.5);
    this.result = this.txt(W / 2, this.CY, '', 30, '#ffffff', true).setOrigin(0.5).setStroke('#000', 6);
    this.root = scene.add
      .container(0, PANEL_Y, [bg, this.title, this.setup, this.punch, this.hint, ringFill, this.ring, this.closing, this.now, this.result])
      .setDepth(29000)
      .setVisible(false);
    scene.input.keyboard?.on('keydown-SPACE', () => this.press());
  }

  private txt(x: number, y: number, s: string, size: number, color: string, bold = false) {
    return this.scene.add.text(x, y, s, { fontFamily: bold ? FONT_BOLD : FONT, fontSize: `${size}px`, color }).setResolution(2);
  }

  /** Restituisce la preparazione (da mostrare subito nella nuvoletta). */
  start(target: string, text: string, onDone: (r: DeliveryResult) => void): string {
    this.active = true;
    this.done = onDone;
    this.t = 0;
    this.ticks = 0;
    this.phase = 'read';
    const [a, b] = splitJoke(text);
    this.title.setText(`Il tuo momento con ${target}`);
    this.setup.setText(a || 'Prendi la mira...').setVisible(true);
    this.punch.setText(b).setVisible(false);
    this.readLeft = a ? Math.min(2.2, 0.7 + a.length * 0.03) : 0.6;
    this.aimDur = 1.25;
    this.hint.setText('Aspetta il momento giusto...');
    for (const o of [this.ring, this.closing, this.now]) o.setVisible(false);
    this.result.setText('');
    this.root.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 120 });
    return a;
  }

  private radius() {
    // si stringe da R0 a 0: il momento giusto è quando arriva su R
    return this.R0 * Math.max(0, 1 - this.t / this.aimDur);
  }

  update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    if (this.phase === 'read') {
      if (this.t >= this.readLeft) {
        this.phase = 'aim';
        this.t = 0;
        this.hint.setText(`${TAP} quando il cerchio azzurro combacia con quello giallo`);
        for (const o of [this.ring, this.closing, this.now]) o.setVisible(true);
        this.now.setAlpha(0.25);
      }
      return;
    }
    const r = this.radius();
    this.closing.setRadius(Math.max(1, r));
    const close = Math.abs(r - this.R) < 14;
    this.now.setAlpha(close ? 1 : 0.25);
    this.ring.setStrokeStyle(6, close ? 0x80ed99 : 0xffd166);
    // tic-tic-tic che costruiscono l'attesa
    const tk = Math.floor(this.t / (this.aimDur / 5));
    if (tk > this.ticks) {
      this.ticks = tk;
      audio.tick(tk >= 4);
    }
    if (r <= 0) this.finish({ mult: 0.6, label: 'Hai esitato...', perfect: false });
  }

  press() {
    if (!this.active || this.phase !== 'aim') return;
    const d = Math.abs(this.radius() - this.R);
    if (d <= 9) this.finish({ mult: 1.6, label: 'Tempo perfetto!', perfect: true });
    else if (d <= 24) this.finish({ mult: 1.2, label: 'Buon tempo', perfect: false });
    else this.finish({ mult: 0.75, label: 'Fuori tempo', perfect: false });
  }

  private finish(r: DeliveryResult) {
    if (!this.active) return;
    this.active = false;
    for (const o of [this.ring, this.closing, this.now]) o.setVisible(false);
    this.setup.setVisible(false);
    this.punch.setVisible(true);
    this.hint.setText('');
    this.result.setText(r.label).setScale(0.6).setColor(r.mult >= 1.2 ? '#80ed99' : r.mult >= 1 ? '#ffffff' : '#ff8fa3');
    this.scene.tweens.add({ targets: this.result, scale: 1, duration: 200, ease: 'Back.Out' });
    this.scene.time.delayedCall(900, () => {
      if (!this.active) this.root.setVisible(false);
    });
    const cb = this.done;
    this.done = undefined;
    cb?.(r);
  }
}

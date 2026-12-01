import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { FONT, FONT_BOLD, H, PANEL_Y, TAP, W } from '../layout';

export type Act = 'standup' | 'canzone' | 'mimo';
export const ACT_NAME: Record<Act, string> = { standup: 'Stand-up comedy', canzone: 'Canzone', mimo: 'Numero da mimo' };

const POSES = ['Inchino', 'Saltello', 'Giravolta', 'Smorfia'];
const POSE_COLORS = [0xef476f, 0xffd166, 0x56cfe1, 0x80ed99];

/**
 * Esibizione sul palco: tre numeri diversi, ognuno col suo minigioco.
 * Restituisce un punteggio 0..1 (quanto è piaciuto al pubblico).
 */
export class Perform {
  active = false;
  /** chiamato a ogni colpo riuscito/sbagliato, per animare il personaggio */
  onBeat?: (ok: boolean) => void;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private title: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  private crowd: Phaser.GameObjects.Rectangle;
  private result: Phaser.GameObjects.Text;
  private act: Act = 'standup';
  private t = 0;
  private done?: (score: number) => void;
  private sev = 0;

  // stand-up: tre battute col cerchio che si stringe
  private ringC: Phaser.GameObjects.Container;
  private ring: Phaser.GameObjects.Arc;
  private closing: Phaser.GameObjects.Arc;
  private ringLabel: Phaser.GameObjects.Text;
  private shot = 0;
  private shots: number[] = [];
  private aim = 1.1;
  private pause = 0;

  // canzone: tocca a tempo
  private songC: Phaser.GameObjects.Container;
  private beatCore: Phaser.GameObjects.Arc;
  private beatPulse: Phaser.GameObjects.Arc;
  private notes: Phaser.GameObjects.Arc[] = [];
  private period = 0.55;
  private beat = 0;
  private tapped = false;
  private hits = 0;
  private judged = 0;
  private ticks = 0;
  private readonly BEATS = 8;
  private readonly LEAD = 0.9;

  // mimo: ripeti le pose
  private mimeC: Phaser.GameObjects.Container;
  private poseBtns: Phaser.GameObjects.Rectangle[] = [];
  private mimeLabel: Phaser.GameObjects.Text;
  private seq: number[] = [];
  private pos = 0;
  private showing = false;

  private readonly CY = 220;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const ph = H - PANEL_Y;
    const bg = scene.add.rectangle(0, 0, W, ph, 0x2a1a08, 1).setOrigin(0).setStrokeStyle(4, 0xffd166);
    bg.setInteractive();
    bg.on('pointerdown', () => this.press());
    this.title = this.txt(16, 12, '', 18, '#ffd166', true);
    this.hint = this.txt(16, 40, '', 15, '#ffffff').setWordWrapWidth(W - 32);
    this.result = this.txt(W / 2, this.CY, '', 30, '#ffffff', true).setOrigin(0.5).setStroke('#000', 6);
    const crowdLabel = this.txt(20, ph - 30, 'PUBBLICO', 11, '#bbbbbb', true);
    const crowdBg = scene.add.rectangle(90, ph - 24, W - 110, 12, 0x3a2e4d).setOrigin(0, 0.5);
    this.crowd = scene.add.rectangle(90, ph - 24, W - 110, 12, 0x80ed99).setOrigin(0, 0.5);

    // stand-up
    this.ring = scene.add.circle(W / 2, this.CY, 44).setStrokeStyle(6, 0xffd166);
    this.closing = scene.add.circle(W / 2, this.CY, 150).setStrokeStyle(4, 0x56cfe1);
    this.ringLabel = this.txt(W / 2, this.CY, '', 20, '#ffd166', true).setOrigin(0.5);
    this.ringC = scene.add.container(0, 0, [scene.add.circle(W / 2, this.CY, 44, 0xffd166, 0.12), this.ring, this.closing, this.ringLabel]);

    // canzone
    this.beatPulse = scene.add.circle(W / 2, this.CY, 40).setStrokeStyle(5, 0xff70a6);
    this.beatCore = scene.add.circle(W / 2, this.CY, 28, 0xff70a6, 0.15);
    const sparts: Phaser.GameObjects.GameObject[] = [this.beatCore, this.beatPulse];
    for (let i = 0; i < this.BEATS; i++) {
      const n = scene.add.circle(W / 2 - ((this.BEATS - 1) / 2) * 30 + i * 30, this.CY + 90, 9, 0x3a2e4d).setStrokeStyle(2, 0xffffff, 0.5);
      this.notes.push(n);
      sparts.push(n);
    }
    this.songC = scene.add.container(0, 0, sparts);

    // mimo
    const mparts: Phaser.GameObjects.GameObject[] = [];
    for (let i = 0; i < 4; i++) {
      const x = W / 2 + (i % 2 ? 1 : -1) * 112;
      const y = 176 + Math.floor(i / 2) * 76;
      const b = scene.add.rectangle(x, y, 210, 66, POSE_COLORS[i], 0.35).setStrokeStyle(3, POSE_COLORS[i]).setInteractive({ useHandCursor: true });
      const t = this.txt(x, y, POSES[i], 18, '#ffffff', true).setOrigin(0.5);
      const idx = i;
      b.on('pointerdown', () => this.poseTap(idx));
      mparts.push(b, t);
      this.poseBtns.push(b);
    }
    this.mimeLabel = this.txt(W / 2, 310, '', 16, '#ffffff', true).setOrigin(0.5);
    mparts.push(this.mimeLabel);
    this.mimeC = scene.add.container(0, 0, mparts);

    this.root = scene.add
      .container(0, PANEL_Y, [bg, this.title, this.hint, this.ringC, this.songC, this.mimeC, crowdLabel, crowdBg, this.crowd, this.result])
      .setDepth(29700)
      .setVisible(false);
    scene.input.keyboard?.on('keydown-SPACE', () => this.press());
  }

  private txt(x: number, y: number, s: string, size: number, color: string, bold = false) {
    return this.scene.add.text(x, y, s, { fontFamily: bold ? FONT_BOLD : FONT, fontSize: `${size}px`, color }).setResolution(2);
  }

  start(act: Act, severity: number, onDone: (score: number) => void) {
    this.active = true;
    this.act = act;
    this.done = onDone;
    this.sev = Phaser.Math.Clamp(severity, 0, 1);
    this.t = 0;
    this.title.setText(`Sul palco: ${ACT_NAME[act]}`);
    this.result.setText('');
    this.crowd.setScale(0.001, 1);
    for (const c of [this.ringC, this.songC, this.mimeC]) c.setVisible(false);
    if (act === 'standup') {
      this.shot = 0;
      this.shots = [];
      this.aim = 1.15 - this.sev * 0.3;
      this.pause = 0.6;
      this.hint.setText(`Tre battute di fila: ${TAP.toLowerCase()} quando il cerchio azzurro combacia con quello giallo.`);
      this.ringC.setVisible(true);
      this.ringLabel.setText('1 / 3');
    } else if (act === 'canzone') {
      this.period = 0.56 - this.sev * 0.1;
      this.beat = 0;
      this.tapped = false;
      this.hits = 0;
      this.judged = 0;
      this.ticks = 0;
      for (const n of this.notes) n.setFillStyle(0x3a2e4d);
      this.hint.setText(`Canta a tempo: ${TAP.toLowerCase()} a ogni battito, quando il cerchio rosa si accende.`);
      this.songC.setVisible(true);
    } else {
      const len = 4 + Math.round(this.sev);
      this.seq = Array.from({ length: len }, () => Phaser.Math.Between(0, 3));
      this.pos = 0;
      this.showing = true;
      this.hint.setText('Guarda le pose del mimo, poi ripetile nello stesso ordine.');
      this.mimeLabel.setText('Guarda...');
      this.poseBtns.forEach((b, i) => b.setFillStyle(POSE_COLORS[i], 0.35));
      const step = 0.55 - this.sev * 0.12;
      this.seq.forEach((c, i) => {
        this.scene.time.delayedCall(500 + i * step * 1000, () => {
          if (!this.active || this.act !== 'mimo') return;
          const b = this.poseBtns[c];
          b.setFillStyle(POSE_COLORS[c], 1);
          audio.tick(true);
          this.scene.time.delayedCall(step * 700, () => b.setFillStyle(POSE_COLORS[c], 0.35));
        });
      });
      this.scene.time.delayedCall(500 + len * step * 1000 + 150, () => {
        if (!this.active || this.act !== 'mimo') return;
        this.showing = false;
        this.t = 0;
        this.mimeLabel.setText(`Tocca a te: 0 / ${len}`);
      });
      this.mimeC.setVisible(true);
    }
    this.root.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 150 });
  }

  private crowdTo(v: number) {
    this.scene.tweens.add({ targets: this.crowd, scaleX: Math.max(0.001, Math.min(1, v)), duration: 200 });
  }

  update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    if (this.act === 'standup') {
      if (this.pause > 0) {
        this.pause -= dt;
        if (this.pause <= 0) this.t = 0;
        this.closing.setRadius(150);
        return;
      }
      const r = 150 * Math.max(0, 1 - this.t / this.aim);
      this.closing.setRadius(Math.max(1, r));
      this.ring.setStrokeStyle(6, Math.abs(r - 44) < 12 ? 0x80ed99 : 0xffd166);
      if (r <= 0) this.shotDone(0);
    } else if (this.act === 'canzone') {
      if (this.ticks < this.BEATS && this.t >= this.LEAD + this.ticks * this.period) {
        this.ticks++;
        audio.tick(true);
      }
      const k = Math.floor((this.t - this.LEAD + this.period / 2) / this.period);
      if (k > this.beat) {
        if (!this.tapped) this.judge(false);
        if (!this.active) return;
        this.beat = k;
        this.tapped = false;
        if (this.beat >= this.BEATS) return this.finish(this.hits / this.BEATS);
      }
      const x = this.t - this.LEAD;
      const ph = Math.abs(x - Math.round(x / this.period) * this.period);
      this.beatPulse.setRadius(28 + Math.min(60, ph * 180));
      this.beatCore.setFillStyle(0xff70a6, ph < 0.09 && this.t > this.LEAD - 0.1 ? 0.85 : 0.15);
    } else if (!this.showing && this.t > 6) {
      this.finish(this.pos / this.seq.length);
    }
  }

  press() {
    if (!this.active) return;
    if (this.act === 'standup') {
      if (this.pause > 0) return;
      const r = 150 * Math.max(0, 1 - this.t / this.aim);
      const d = Math.abs(r - 44);
      this.shotDone(d <= 9 ? 1 : d <= 24 ? 0.7 : 0.25);
    } else if (this.act === 'canzone') {
      if (this.tapped || this.t < this.LEAD - this.period / 2) return;
      this.tapped = true;
      const x = this.t - this.LEAD;
      const ph = Math.abs(x - Math.round(x / this.period) * this.period);
      this.judge(ph < 0.12);
    }
  }

  private shotDone(acc: number) {
    this.shots.push(acc);
    this.onBeat?.(acc >= 0.7);
    if (acc >= 1) audio.rimshot();
    else if (acc >= 0.7) audio.chuckle(1);
    else audio.cricket();
    this.crowdTo(this.shots.reduce((a, b) => a + b, 0) / 3);
    if (this.shots.length >= 3) return this.finish(this.shots.reduce((a, b) => a + b, 0) / 3);
    this.ringLabel.setText(`${this.shots.length + 1} / 3`);
    this.aim *= 0.88;
    this.pause = 0.55;
  }

  private judge(ok: boolean) {
    if (this.judged >= this.BEATS) return;
    this.notes[this.judged].setFillStyle(ok ? 0x80ed99 : 0xef476f);
    this.judged++;
    if (ok) this.hits++;
    this.onBeat?.(ok);
    this.crowdTo(this.hits / this.BEATS);
  }

  private poseTap(i: number) {
    if (!this.active || this.act !== 'mimo' || this.showing) return;
    const b = this.poseBtns[i];
    b.setFillStyle(POSE_COLORS[i], 1);
    this.scene.time.delayedCall(140, () => b.setFillStyle(POSE_COLORS[i], 0.35));
    if (this.seq[this.pos] !== i) {
      this.onBeat?.(false);
      return this.finish(this.pos / this.seq.length);
    }
    this.pos++;
    this.onBeat?.(true);
    audio.tick(true);
    this.mimeLabel.setText(`Tocca a te: ${this.pos} / ${this.seq.length}`);
    this.crowdTo(this.pos / this.seq.length);
    if (this.pos >= this.seq.length) this.finish(1);
  }

  private finish(score: number) {
    if (!this.active) return;
    this.active = false;
    for (const c of [this.ringC, this.songC, this.mimeC]) c.setVisible(false);
    this.crowdTo(score);
    const label = score >= 0.8 ? 'Ovazione!' : score >= 0.5 ? 'Applausi' : score >= 0.3 ? 'Qualche risata...' : 'Fischi dal pubblico';
    this.result.setText(label).setScale(0.6).setColor(score >= 0.5 ? '#80ed99' : score >= 0.3 ? '#ffffff' : '#ff8fa3');
    this.scene.tweens.add({ targets: this.result, scale: 1, duration: 220, ease: 'Back.Out' });
    this.scene.time.delayedCall(1100, () => {
      if (!this.active) this.root.setVisible(false);
    });
    const cb = this.done;
    this.done = undefined;
    cb?.(score);
  }
}

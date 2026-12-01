import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { FONT, FONT_BOLD, H, PANEL_Y, TAP, W } from '../layout';

export interface StareResult {
  hits: number;
  misses: number;
}

const BEATS = 6;

/**
 * Sfida di sguardi: tu e il bersaglio vi fissate. A ogni battito tocca
 * a tempo: se sei preciso cede lui, se sbagli rischi di cedere tu.
 */
export class Stare {
  active = false;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private me: Phaser.GameObjects.Image;
  private them: Phaser.GameObjects.Image;
  private pulse: Phaser.GameObjects.Arc;
  private core: Phaser.GameObjects.Arc;
  private pips: Phaser.GameObjects.Arc[] = [];
  private title: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  private result: Phaser.GameObjects.Text;
  private t = 0;
  private period = 0.7;
  private beat = 0;
  private tapped = false;
  private hits = 0;
  private misses = 0;
  private lead = 0.8;
  private ticks = 0;
  private done?: (r: StareResult) => void;
  private readonly CY = 210;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const ph = H - PANEL_Y;
    const bg = scene.add.rectangle(0, 0, W, ph, 0x1d1029, 1).setOrigin(0).setStrokeStyle(4, 0xb388eb);
    bg.setInteractive();
    bg.on('pointerdown', () => this.press());
    this.title = scene.add.text(16, 12, '', { fontFamily: FONT_BOLD, fontSize: '18px', color: '#b388eb' }).setResolution(2);
    this.hint = scene.add
      .text(W / 2, 46, `${TAP} a ogni battito, quando il cerchio si accende`, { fontFamily: FONT, fontSize: '16px', color: '#dddddd' })
      .setOrigin(0.5, 0)
      .setResolution(2);
    this.me = scene.add.image(110, this.CY - 84, '__DEFAULT').setOrigin(0.5, 0).setScale(1);
    this.them = scene.add.image(W - 110, this.CY - 84, '__DEFAULT').setOrigin(0.5, 0).setScale(1).setFlipX(true);
    this.pulse = scene.add.circle(W / 2, this.CY, 40).setStrokeStyle(5, 0xffd166);
    this.core = scene.add.circle(W / 2, this.CY, 26, 0xffd166, 0.15);
    const parts: Phaser.GameObjects.GameObject[] = [bg, this.title, this.hint, this.me, this.them, this.core, this.pulse];
    for (let i = 0; i < BEATS; i++) {
      const p = scene.add.circle(W / 2 - ((BEATS - 1) / 2) * 26 + i * 26, ph - 46, 8, 0x3a2e4d).setStrokeStyle(2, 0xffffff, 0.5);
      this.pips.push(p);
      parts.push(p);
    }
    this.result = scene.add
      .text(W / 2, this.CY, '', { fontFamily: FONT_BOLD, fontSize: '28px', color: '#ffffff', stroke: '#000', strokeThickness: 6 })
      .setOrigin(0.5)
      .setResolution(2);
    parts.push(this.result);
    this.root = scene.add.container(0, PANEL_Y, parts).setDepth(29500).setVisible(false);
    scene.input.keyboard?.on('keydown-SPACE', () => this.press());
  }

  start(target: string, meTex: string, themTex: string, onDone: (r: StareResult) => void) {
    this.active = true;
    this.done = onDone;
    this.t = 0;
    this.beat = 0;
    this.ticks = 0;
    this.hits = 0;
    this.misses = 0;
    this.tapped = false;
    this.period = 0.72;
    this.title.setText(`Sfida di sguardi con ${target}`);
    this.me.setTexture(meTex).setCrop(0, 24, 96, 150).setFlipX(false);
    this.them.setTexture(themTex).setCrop(0, 24, 96, 150).setFlipX(true);
    for (const p of this.pips) p.setFillStyle(0x3a2e4d);
    this.result.setText('');
    this.root.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 150 });
  }

  /** fase dentro il battito corrente, 0 = battito esatto */
  private phase() {
    const x = this.t - this.lead;
    return x - Math.round(x / this.period) * this.period;
  }

  update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    // battito k cade a lead + k·periodo; la sua finestra finisce mezzo periodo dopo
    const k = Math.floor((this.t - this.lead + this.period / 2) / this.period);
    if (k > this.beat) {
      if (!this.tapped) this.mark(false);
      if (!this.active) return;
      this.beat = k;
      this.tapped = false;
      if (this.beat >= BEATS) return this.finish();
    }
    if (this.ticks < BEATS && this.t >= this.lead + this.ticks * this.period) {
      this.ticks++;
      audio.tick(true);
    }
    const ph = Math.abs(this.phase());
    const near = ph < 0.1 && this.t > this.lead - 0.1;
    this.pulse.setRadius(26 + Math.min(60, ph * 160));
    this.core.setFillStyle(0xffd166, near ? 0.8 : 0.15);
  }

  press() {
    if (!this.active || this.tapped || this.t < this.lead - this.period / 2) return;
    this.tapped = true;
    this.mark(Math.abs(this.phase()) < 0.13);
  }

  private mark(ok: boolean) {
    const i = this.hits + this.misses;
    if (i >= BEATS) return;
    if (ok) {
      this.hits++;
      this.pips[i].setFillStyle(0x80ed99);
      this.scene.tweens.add({ targets: this.them, x: W - 110 + 4, yoyo: true, repeat: 2, duration: 40 });
      audio.chuckle(1.2);
    } else {
      this.misses++;
      this.pips[i].setFillStyle(0xef476f);
      this.scene.tweens.add({ targets: this.me, x: 114, yoyo: true, repeat: 2, duration: 40 });
    }
    if (this.hits + this.misses >= BEATS) this.finish();
  }

  private finish() {
    if (!this.active) return;
    this.active = false;
    while (this.hits + this.misses < BEATS) this.misses++;
    const label = this.hits >= 5 ? 'Ha distolto lo sguardo!' : this.hits >= 3 ? 'Sfida pari' : 'Hai abbassato gli occhi...';
    this.result.setText(label).setScale(0.6).setColor(this.hits >= 5 ? '#80ed99' : this.hits >= 3 ? '#ffffff' : '#ff8fa3');
    this.scene.tweens.add({ targets: this.result, scale: 1, duration: 200, ease: 'Back.Out' });
    this.scene.time.delayedCall(900, () => {
      if (!this.active) this.root.setVisible(false);
    });
    const cb = this.done;
    this.done = undefined;
    cb?.({ hits: this.hits, misses: this.misses });
  }
}

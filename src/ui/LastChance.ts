import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { FONT, FONT_BOLD, H, PANEL_Y, W, WIDE } from '../layout';

const NEED = 11;
const TIME = 2;

/**
 * Ultima possibilità: stai per scoppiare a ridere. Tocca all'impazzata
 * per ricacciare dentro la risata.
 */
export class LastChance {
  active = false;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private btn: Phaser.GameObjects.Rectangle;
  private count: Phaser.GameObjects.Text;
  private bar: Phaser.GameObjects.Rectangle;
  private fill: Phaser.GameObjects.Rectangle;
  private result: Phaser.GameObjects.Text;
  private taps = 0;
  private t = 0;
  private done?: (saved: boolean) => void;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const ph = H - PANEL_Y;
    const bg = scene.add.rectangle(0, 0, W, ph, 0x3a0d18, 1).setOrigin(0).setStrokeStyle(5, 0xffd166);
    bg.setInteractive();
    bg.on('pointerdown', () => this.tap());
    const title = scene.add
      .text(W / 2, 30, 'STAI PER RIDERE!', { fontFamily: FONT_BOLD, fontSize: '30px', color: '#ffd166' })
      .setOrigin(0.5)
      .setResolution(2);
    const hint = scene.add
      .text(W / 2, 70, WIDE ? 'Premi SPAZIO all\'impazzata per trattenerti' : 'Tocca all\'impazzata per trattenerti', { fontFamily: FONT, fontSize: '18px', color: '#ffffff' })
      .setOrigin(0.5)
      .setResolution(2);
    this.btn = scene.add.rectangle(W / 2, 200, W - 60, 150, 0xef476f).setStrokeStyle(4, 0xffffff);
    this.count = scene.add
      .text(W / 2, 200, '', { fontFamily: FONT_BOLD, fontSize: '44px', color: '#ffffff' })
      .setOrigin(0.5)
      .setResolution(2);
    this.bar = scene.add.rectangle(30, 312, W - 60, 14, 0x1a1325).setOrigin(0, 0.5);
    this.fill = scene.add.rectangle(30, 312, W - 60, 14, 0x80ed99).setOrigin(0, 0.5);
    this.result = scene.add
      .text(W / 2, 200, '', { fontFamily: FONT_BOLD, fontSize: '32px', color: '#ffffff', stroke: '#000', strokeThickness: 6 })
      .setOrigin(0.5)
      .setResolution(2);
    this.root = scene.add
      .container(0, PANEL_Y, [bg, title, hint, this.btn, this.count, this.bar, this.fill, this.result])
      .setDepth(32000)
      .setVisible(false);
    scene.input.keyboard?.on('keydown-SPACE', () => this.tap());
  }

  start(onDone: (saved: boolean) => void) {
    this.active = true;
    this.done = onDone;
    this.taps = 0;
    this.t = 0;
    this.count.setText(`0 / ${NEED}`).setVisible(true);
    this.result.setText('');
    this.fill.scaleX = 0.001;
    this.root.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 100 });
    this.scene.cameras.main.shake(300, 0.006);
  }

  private tap() {
    if (!this.active) return;
    this.taps++;
    audio.tick(this.taps % 2 === 0);
    this.count.setText(`${this.taps} / ${NEED}`);
    this.fill.scaleX = Math.min(1, this.taps / NEED);
    this.scene.tweens.add({ targets: this.btn, scaleX: 0.96, scaleY: 0.9, yoyo: true, duration: 50 });
    if (this.taps >= NEED) this.finish(true);
  }

  update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    this.btn.setFillStyle(Math.floor(this.t * 8) % 2 ? 0xef476f : 0xd62850);
    if (this.t >= TIME) this.finish(false);
  }

  private finish(saved: boolean) {
    if (!this.active) return;
    this.active = false;
    this.count.setVisible(false);
    this.result.setText(saved ? 'Salvato per un soffio!' : 'Non ce la fai più...').setColor(saved ? '#80ed99' : '#ff8fa3');
    this.scene.time.delayedCall(700, () => {
      if (!this.active) this.root.setVisible(false);
    });
    const cb = this.done;
    this.done = undefined;
    cb?.(saved);
  }
}

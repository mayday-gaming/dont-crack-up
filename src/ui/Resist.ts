import Phaser from 'phaser';

export interface ResistResult {
  factor: number;
  label: string;
}

/**
 * Minigioco "trattieni la risata": un indicatore oscilla sulla barra,
 * premi TRATTIENI quando è nella zona verde.
 */
export class Resist {
  active = false;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private zone: Phaser.GameObjects.Rectangle;
  private zoneCore: Phaser.GameObjects.Rectangle;
  private needle: Phaser.GameObjects.Rectangle;
  private timeBar: Phaser.GameObjects.Rectangle;
  private title: Phaser.GameObjects.Text;
  private t = 0;
  private dur = 2.4;
  private speed = 4;
  private zc = 0.5;
  private zw = 0.2;
  private done?: (r: ResistResult) => void;
  private readonly W = 320;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const W = this.W;
    const bg = scene.add.rectangle(0, 0, W + 40, 128, 0x14101c, 0.92).setStrokeStyle(2, 0xef476f);
    this.title = scene.add
      .text(0, -46, 'Ti stanno provocando!', { fontFamily: 'Arial Black, Arial', fontSize: '16px', color: '#ffd166' })
      .setOrigin(0.5)
      .setResolution(2);
    const track = scene.add.rectangle(0, -14, W, 18, 0x3a2e4d).setStrokeStyle(1, 0x8f6aa8);
    this.zone = scene.add.rectangle(0, -14, W, 18, 0x52b788, 0.6);
    this.zoneCore = scene.add.rectangle(0, -14, W, 18, 0x80ed99, 0.95);
    this.needle = scene.add.rectangle(0, -14, 4, 28, 0xffffff);
    this.timeBar = scene.add.rectangle(-W / 2, 4, W, 4, 0xef476f).setOrigin(0, 0.5);
    const btn = scene.add.rectangle(0, 38, 200, 40, 0xef476f).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
    btn.setData('ui', true);
    const btnT = scene.add
      .text(0, 38, 'TRATTIENI!', { fontFamily: 'Arial Black, Arial', fontSize: '18px', color: '#ffffff' })
      .setOrigin(0.5)
      .setResolution(2);
    btn.on('pointerdown', () => this.press());
    this.root = scene.add
      .container(480, 470, [bg, this.title, track, this.zone, this.zoneCore, this.needle, this.timeBar, btn, btnT])
      .setDepth(30000)
      .setVisible(false);
    bg.setInteractive().setData('ui', true);
    scene.input.keyboard?.on('keydown-SPACE', () => this.press());
  }

  start(pressure: number, onDone: (r: ResistResult) => void) {
    this.active = true;
    this.done = onDone;
    this.t = 0;
    // più sei vicino a ridere, più è difficile
    this.speed = 3.2 + pressure * 3.5 + Math.random() * 0.8;
    this.zw = Phaser.Math.Clamp(0.24 - pressure * 0.1, 0.12, 0.24);
    this.zc = Phaser.Math.FloatBetween(0.2, 0.8);
    this.zone.setScale(this.zw * 2, 1).setX((this.zc - 0.5) * this.W);
    this.zoneCore.setScale(this.zw, 1).setX((this.zc - 0.5) * this.W);
    this.title.setText('Ti stanno provocando!');
    this.root.setVisible(true).setScale(0.8).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, scale: 1, alpha: 1, duration: 120 });
  }

  private pos() {
    return (Math.sin(this.t * this.speed - Math.PI / 2) + 1) / 2;
  }

  update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    this.needle.setX((this.pos() - 0.5) * this.W);
    this.timeBar.scaleX = Math.max(0.001, 1 - this.t / this.dur);
    if (this.t >= this.dur) this.finish({ factor: 1, label: 'Non hai trattenuto!' });
  }

  press() {
    if (!this.active) return;
    const d = Math.abs(this.pos() - this.zc);
    if (d <= this.zw / 2) this.finish({ factor: 0.15, label: 'Impassibile!' });
    else if (d <= this.zw) this.finish({ factor: 0.55, label: 'Per un pelo...' });
    else this.finish({ factor: 1, label: 'Ti è scappato un sorriso' });
  }

  private finish(r: ResistResult) {
    if (!this.active) return;
    this.active = false;
    this.title.setText(r.label);
    this.scene.time.delayedCall(350, () => {
      if (!this.active) this.root.setVisible(false);
    });
    const cb = this.done;
    this.done = undefined;
    cb?.(r);
  }
}

import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { FONT, FONT_BOLD, H, PANEL_Y, W } from '../layout';

export interface ResistResult {
  factor: number;
  label: string;
}

/** Divide una battuta in preparazione + finale, per raccontarla in due tempi. */
export function splitJoke(text: string): [string, string] {
  const t = text.replace(/\*/g, '').trim();
  const re = /[?!.:…»]\s+(?=\S)/g;
  let cut = -1;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) if (m.index < t.length - 4) cut = m.index + 1;
  if (cut < 8) return ['', t];
  return [t.slice(0, cut).trim(), t.slice(cut).trim()];
}

type Mode = 'lancetta' | 'respiro' | 'pensieri';

const SAD = [
  'le tasse',
  'il lunedì mattina',
  'la bolletta della luce',
  'il dentista',
  'la fila alla posta',
  'il raccordo all\'ora di punta',
  'la sveglia alle sei',
  'la dichiarazione dei redditi',
  'il wi-fi che non va',
  'la pioggia ad agosto',
];
const FUNNY = [
  'una papera col cappello',
  'il solletico',
  'un gatto che starnutisce',
  'la nonna che balla',
  'un pinguino in monopattino',
  'una pernacchia',
  'un polpo che fa yoga',
  'lo zio che canta',
  'un cane con gli occhiali',
  'un fungo che balla il tango',
];

/**
 * Quando ti provocano: prima ascolti la battuta (in due tempi), poi
 * devi resistere con una di tre prove, scelte a rotazione.
 */
export class Resist {
  active = false;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private mode: Mode = 'lancetta';
  /** per i test: forza la prova successiva */
  forceMode: Mode | null = null;
  private lastMode: Mode | null = null;
  private phase: 'read' | 'hold' = 'read';
  private t = 0;
  private readLeft = 0;
  private punchAt = 0;
  private dur = 2.6;
  private pressure = 0;
  private done?: (r: ResistResult) => void;

  private title: Phaser.GameObjects.Text;
  private setup: Phaser.GameObjects.Text;
  private punch: Phaser.GameObjects.Text;
  private hint: Phaser.GameObjects.Text;
  private result: Phaser.GameObjects.Text;
  private timeBar: Phaser.GameObjects.Rectangle;

  // lancetta
  private readonly BW = 480;
  private lanc: Phaser.GameObjects.Container;
  private zone: Phaser.GameObjects.Rectangle;
  private zoneCore: Phaser.GameObjects.Rectangle;
  private needle: Phaser.GameObjects.Rectangle;
  private speed = 3;
  private zc = 0.5;
  private zw = 0.2;

  // respiro
  private resp: Phaser.GameObjects.Container;
  private lung: Phaser.GameObjects.Arc;
  private lungLabel: Phaser.GameObjects.Text;
  private breaths: number[] = [];
  private period = 1;

  // pensieri tristi
  private pens: Phaser.GameObjects.Container;
  private words: { bg: Phaser.GameObjects.Rectangle; t: Phaser.GameObjects.Text; sad: boolean }[] = [];

  private readonly CY = 236; // centro dell'area di gioco del pannello

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const ph = H - PANEL_Y;
    const bg = scene.add.rectangle(0, 0, W, ph, 0x2a0f1c, 1).setOrigin(0).setStrokeStyle(4, 0xef476f);
    bg.setInteractive();
    bg.on('pointerdown', () => this.press());
    this.title = this.txt(16, 12, '', 17, '#ffd166', true);
    this.setup = this.txt(16, 42, '', 19, '#e8e8e8').setWordWrapWidth(W - 32).setLineSpacing(2);
    this.punch = this.txt(16, 80, '', 21, '#ffffff', true).setWordWrapWidth(W - 32).setLineSpacing(2).setMaxLines(4);
    this.hint = this.txt(W / 2, 168, '', 17, '#ffffff', true).setOrigin(0.5);
    this.result = this.txt(W / 2, this.CY + 20, '', 30, '#ffffff', true).setOrigin(0.5).setStroke('#000', 6);
    this.timeBar = scene.add.rectangle(20, ph - 14, W - 40, 6, 0xef476f).setOrigin(0, 0.5);

    // --- lancetta
    const BW = this.BW;
    const track = scene.add.rectangle(W / 2, this.CY, BW, 50, 0x3a2e4d).setStrokeStyle(2, 0x8f6aa8);
    this.zone = scene.add.rectangle(W / 2, this.CY, BW, 50, 0x52b788, 0.65);
    this.zoneCore = scene.add.rectangle(W / 2, this.CY, BW, 50, 0x80ed99, 1);
    this.needle = scene.add.rectangle(W / 2, this.CY, 8, 72, 0xffffff).setStrokeStyle(2, 0x000000);
    this.lanc = scene.add.container(0, 0, [track, this.zone, this.zoneCore, this.needle]);

    // --- respiro
    const ringOut = scene.add.circle(W / 2, this.CY + 20, 70).setStrokeStyle(4, 0x80ed99);
    this.lung = scene.add.circle(W / 2, this.CY + 20, 70, 0x56cfe1, 0.55);
    this.lungLabel = this.txt(W / 2, this.CY + 20, '', 22, '#ffffff', true).setOrigin(0.5);
    this.resp = scene.add.container(0, 0, [ringOut, this.lung, this.lungLabel]);

    // --- pensieri tristi
    const wparts: Phaser.GameObjects.GameObject[] = [];
    for (let i = 0; i < 3; i++) {
      const y = 214 + i * 56;
      const b = scene.add.rectangle(W / 2, y, W - 60, 48, 0x3a2e4d).setStrokeStyle(2, 0xffffff, 0.7).setInteractive({ useHandCursor: true });
      const t = this.txt(W / 2, y, '', 20, '#ffffff', true).setOrigin(0.5);
      const idx = i;
      b.on('pointerdown', () => this.pickWord(idx));
      wparts.push(b, t);
      this.words.push({ bg: b, t, sad: false });
    }
    this.pens = scene.add.container(0, 0, wparts);

    this.root = scene.add
      .container(0, PANEL_Y, [bg, this.title, this.setup, this.punch, this.hint, this.lanc, this.resp, this.pens, this.timeBar, this.result])
      .setDepth(30000)
      .setVisible(false);
    scene.input.keyboard?.on('keydown-SPACE', () => this.press());
  }

  private txt(x: number, y: number, s: string, size: number, color: string, bold = false) {
    return this.scene.add.text(x, y, s, { fontFamily: bold ? FONT_BOLD : FONT, fontSize: `${size}px`, color }).setResolution(2);
  }

  start(attacker: string, text: string, pressure: number, onDone: (r: ResistResult) => void) {
    this.active = true;
    this.done = onDone;
    this.t = 0;
    this.phase = 'read';
    this.pressure = pressure;
    const [a, b] = splitJoke(text);
    this.title.setText(`${attacker} ci prova con te`);
    this.setup.setText(a).setVisible(true);
    this.punch.setText(b).setAlpha(a ? 0 : 1).setVisible(true);
    this.punch.setY(a ? 42 + this.setup.height + 8 : 42);
    this.punchAt = a ? Math.min(2.4, 0.6 + a.length * 0.035) : 0;
    this.readLeft = this.punchAt + Math.min(2.6, 0.9 + b.length * 0.03);
    // prova a rotazione, mai due volte di fila la stessa
    const modes: Mode[] = (['lancetta', 'respiro', 'pensieri'] as Mode[]).filter((m) => m !== this.lastMode);
    this.mode = this.forceMode ?? Phaser.Utils.Array.GetRandom(modes);
    this.forceMode = null;
    this.lastMode = this.mode;
    this.hint.setText('').setVisible(false);
    this.lanc.setVisible(false);
    this.resp.setVisible(false);
    this.pens.setVisible(false);
    this.result.setText('');
    this.timeBar.setVisible(false);
    this.root.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 120 });
  }

  private beginHold() {
    this.phase = 'hold';
    this.t = 0;
    // il testo resta in alto, piccolo, così la prova ha spazio
    this.setup.setVisible(false);
    this.punch.setY(42);
    this.timeBar.setVisible(true).setScale(1, 1);
    this.hint.setVisible(true);
    const p = this.pressure;
    if (this.mode === 'lancetta') {
      this.dur = 2.6;
      this.speed = 2.1 + p * 2 + Math.random() * 0.4;
      this.zw = Phaser.Math.Clamp(0.26 - p * 0.1, 0.15, 0.26);
      this.zc = Phaser.Math.FloatBetween(0.22, 0.78);
      this.zone.setScale(this.zw * 2, 1).setX(W / 2 + (this.zc - 0.5) * this.BW);
      this.zoneCore.setScale(this.zw, 1).setX(W / 2 + (this.zc - 0.5) * this.BW);
      this.hint.setText('Tocca quando la lancetta è sul verde');
      this.lanc.setVisible(true);
    } else if (this.mode === 'respiro') {
      this.dur = 3.6;
      this.period = 1.0 - p * 0.25;
      this.breaths = [];
      this.hint.setText('Respira: tocca quando il cerchio è pieno (3 volte)');
      this.lungLabel.setText('0 / 3');
      this.resp.setVisible(true);
    } else {
      this.dur = 2.6 - p * 0.5;
      this.hint.setText('Pensa a qualcosa di triste. Presto!');
      const sad = Phaser.Utils.Array.GetRandom(SAD);
      const f = Phaser.Utils.Array.Shuffle(FUNNY.slice()).slice(0, 2);
      const opts = Phaser.Utils.Array.Shuffle([
        { s: sad, sad: true },
        { s: f[0], sad: false },
        { s: f[1], sad: false },
      ]);
      opts.forEach((o, i) => {
        this.words[i].sad = o.sad;
        this.words[i].t.setText(o.s);
        this.words[i].bg.setFillStyle(0x3a2e4d);
      });
      this.pens.setVisible(true);
    }
    audio.tick(true);
  }

  update(dt: number) {
    if (!this.active) return;
    this.t += dt;
    if (this.phase === 'read') {
      if (this.punch.alpha === 0 && this.t >= this.punchAt) {
        this.punch.setAlpha(0.01);
        this.scene.tweens.add({ targets: this.punch, alpha: 1, duration: 200 });
      }
      if (this.t >= this.readLeft) this.beginHold();
      return;
    }
    this.timeBar.scaleX = Math.max(0.001, 1 - this.t / this.dur);
    if (this.mode === 'lancetta') {
      this.needle.setX(W / 2 + (this.lancPos() - 0.5) * this.BW);
    } else if (this.mode === 'respiro') {
      this.lung.setScale(this.lungScale());
    }
    if (this.t >= this.dur) {
      if (this.mode === 'respiro' && this.breaths.length) this.scoreBreath();
      else this.finish({ factor: 1.15, label: 'Troppo tardi!' });
    }
  }

  private lancPos() {
    return (Math.sin(this.t * this.speed - Math.PI / 2) + 1) / 2;
  }

  private lungScale() {
    return 0.3 + 0.7 * ((Math.sin((this.t / this.period) * Math.PI * 2 - Math.PI / 2) + 1) / 2);
  }

  press() {
    if (!this.active || this.phase !== 'hold') return;
    if (this.mode === 'lancetta') {
      const d = Math.abs(this.lancPos() - this.zc);
      if (d <= this.zw / 2) this.finish({ factor: 0.3, label: 'Impassibile!' });
      else if (d <= this.zw) this.finish({ factor: 0.65, label: 'Per un pelo...' });
      else this.finish({ factor: 1.15, label: 'Ti è scappato!' });
    } else if (this.mode === 'respiro') {
      const acc = Phaser.Math.Clamp((this.lungScale() - 0.3) / 0.7, 0, 1);
      this.breaths.push(acc);
      audio.tick(acc > 0.85);
      this.lungLabel.setText(`${this.breaths.length} / 3`);
      this.scene.tweens.add({ targets: this.lungLabel, scale: 1.3, yoyo: true, duration: 90 });
      if (this.breaths.length >= 3) this.scoreBreath();
    }
  }

  private scoreBreath() {
    while (this.breaths.length < 3) this.breaths.push(0);
    const avg = this.breaths.reduce((a, b) => a + b, 0) / this.breaths.length;
    if (avg > 0.85) this.finish({ factor: 0.3, label: 'Respiro da monaco!' });
    else if (avg > 0.6) this.finish({ factor: 0.65, label: 'Quasi calmo...' });
    else this.finish({ factor: 1.15, label: 'Fiato corto: ti scappa!' });
  }

  private pickWord(i: number) {
    if (!this.active || this.phase !== 'hold' || this.mode !== 'pensieri') return;
    const w = this.words[i];
    w.bg.setFillStyle(w.sad ? 0x2d6a4f : 0x9b2335);
    if (w.sad) this.finish({ factor: 0.3, label: 'Che tristezza. Funziona!' });
    else this.finish({ factor: 1.3, label: 'Ci hai pensato... e ridi!' });
  }

  private finish(r: ResistResult) {
    if (!this.active) return;
    this.active = false;
    this.lanc.setVisible(false);
    this.resp.setVisible(false);
    this.hint.setVisible(false);
    this.timeBar.setVisible(false);
    this.result.setText(r.label).setScale(0.6);
    this.scene.tweens.add({ targets: this.result, scale: 1, duration: 200, ease: 'Back.Out' });
    this.scene.time.delayedCall(this.mode === 'pensieri' ? 900 : 750, () => {
      if (!this.active) {
        this.root.setVisible(false);
        this.pens.setVisible(false);
      }
    });
    const cb = this.done;
    this.done = undefined;
    cb?.(r);
  }
}

import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { FONT, FONT_BOLD, H, PANEL_Y, TAP, W } from '../layout';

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

export type Mode = 'lancetta' | 'respiro' | 'pensieri' | 'morso' | 'sequenza' | 'conti';
export const ALL_MODES: Mode[] = ['lancetta', 'respiro', 'pensieri', 'morso', 'sequenza', 'conti'];

export interface ResistOpts {
  attacker: string;
  text: string;
  /** 0..1: quanto è dura la prova (rischio, punto debole, difficoltà) */
  severity: number;
  weak: boolean;
  modes: Mode[];
}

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
const SEQ_COLORS = [0xef476f, 0xffd166, 0x56cfe1, 0x80ed99];
const SEQ_NAMES = ['ROSSO', 'GIALLO', 'BLU', 'VERDE'];

/**
 * Quando ti provocano: prima ascolti la battuta (in due tempi), poi
 * devi resistere con una prova scelta a rotazione. Più la situazione è
 * grave (stai per ridere, ti hanno preso sul punto debole, difficoltà
 * alta), più la prova è dura.
 */
export class Resist {
  active = false;
  /** per i test: forza la prova successiva */
  forceMode: Mode | null = null;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private mode: Mode = 'lancetta';
  private lastMode: Mode | null = null;
  private phase: 'read' | 'hold' = 'read';
  private t = 0;
  private readLeft = 0;
  private punchAt = 0;
  private dur = 2.6;
  private sev = 0;
  private done?: (r: ResistResult) => void;

  private bg: Phaser.GameObjects.Rectangle;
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
  private breathsNeed = 3;
  private period = 1;

  // pensieri tristi / conti: righe di scelte
  private pick: Phaser.GameObjects.Container;
  private opts: { bg: Phaser.GameObjects.Rectangle; t: Phaser.GameObjects.Text; ok: boolean }[] = [];

  // morso: tieni premuto e lascia sul verde
  private bite: Phaser.GameObjects.Container;
  private biteFill: Phaser.GameObjects.Rectangle;
  private biteZone: Phaser.GameObjects.Rectangle;
  private biteLabel: Phaser.GameObjects.Text;
  private holding = false;
  private biteV = 0;
  private biteRate = 0.6;
  private biteLo = 0.66;
  private biteHi = 0.84;

  // sequenza: ripeti i colori
  private seqC: Phaser.GameObjects.Container;
  private seqBtns: Phaser.GameObjects.Rectangle[] = [];
  private seqLabel: Phaser.GameObjects.Text;
  private seq: number[] = [];
  private seqPos = 0;
  private seqShowing = false;

  private readonly CY = 236;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const ph = H - PANEL_Y;
    this.bg = scene.add.rectangle(0, 0, W, ph, 0x2a0f1c, 1).setOrigin(0).setStrokeStyle(4, 0xef476f);
    this.bg.setInteractive();
    this.bg.on('pointerdown', () => this.press());
    this.bg.on('pointerup', () => this.release());
    this.bg.on('pointerout', () => this.release());
    this.title = this.txt(16, 12, '', 17, '#ffd166', true);
    this.setup = this.txt(16, 42, '', 19, '#e8e8e8').setWordWrapWidth(W - 32).setLineSpacing(2);
    this.punch = this.txt(16, 80, '', 21, '#ffffff', true).setWordWrapWidth(W - 32).setLineSpacing(2).setMaxLines(4);
    this.hint = this.txt(W / 2, 166, '', 16, '#ffffff', true).setOrigin(0.5);
    this.result = this.txt(W / 2, this.CY + 20, '', 30, '#ffffff', true).setOrigin(0.5).setStroke('#000', 6);
    this.timeBar = scene.add.rectangle(20, ph - 8, W - 40, 6, 0xef476f).setOrigin(0, 0.5);

    // --- lancetta
    const BW = this.BW;
    const track = scene.add.rectangle(W / 2, this.CY, BW, 50, 0x3a2e4d).setStrokeStyle(2, 0x8f6aa8);
    this.zone = scene.add.rectangle(W / 2, this.CY, BW, 50, 0x52b788, 0.65);
    this.zoneCore = scene.add.rectangle(W / 2, this.CY, BW, 50, 0x80ed99, 1);
    this.needle = scene.add.rectangle(W / 2, this.CY, 8, 72, 0xffffff).setStrokeStyle(2, 0x000000);
    this.lanc = scene.add.container(0, 0, [track, this.zone, this.zoneCore, this.needle]);

    // --- respiro
    const ringOut = scene.add.circle(W / 2, this.CY + 30, 70).setStrokeStyle(4, 0x80ed99);
    this.lung = scene.add.circle(W / 2, this.CY + 30, 70, 0x56cfe1, 0.55);
    this.lungLabel = this.txt(W / 2, this.CY + 30, '', 22, '#ffffff', true).setOrigin(0.5);
    this.resp = scene.add.container(0, 0, [ringOut, this.lung, this.lungLabel]);

    // --- scelte (pensieri tristi, conti)
    const pparts: Phaser.GameObjects.GameObject[] = [];
    for (let i = 0; i < 4; i++) {
      const y = 202 + i * 46;
      const b = scene.add.rectangle(W / 2, y, W - 60, 40, 0x3a2e4d).setStrokeStyle(2, 0xffffff, 0.7).setInteractive({ useHandCursor: true });
      const t = this.txt(W / 2, y, '', 19, '#ffffff', true).setOrigin(0.5);
      const idx = i;
      b.on('pointerdown', () => this.choose(idx));
      pparts.push(b, t);
      this.opts.push({ bg: b, t, ok: false });
    }
    this.pick = scene.add.container(0, 0, pparts);

    // --- morso
    const biteTrack = scene.add.rectangle(W / 2 - 200, this.CY + 10, 400, 46, 0x3a2e4d).setOrigin(0, 0.5).setStrokeStyle(2, 0x8f6aa8);
    this.biteZone = scene.add.rectangle(W / 2 - 200, this.CY + 10, 400, 46, 0x80ed99, 0.85).setOrigin(0, 0.5);
    this.biteFill = scene.add.rectangle(W / 2 - 200, this.CY + 10, 400, 30, 0xef476f).setOrigin(0, 0.5);
    this.biteLabel = this.txt(W / 2, this.CY + 70, '', 18, '#ffffff', true).setOrigin(0.5);
    this.bite = scene.add.container(0, 0, [biteTrack, this.biteZone, this.biteFill, this.biteLabel]);

    // --- sequenza
    const sparts: Phaser.GameObjects.GameObject[] = [];
    for (let i = 0; i < 4; i++) {
      const x = W / 2 + (i % 2 ? 1 : -1) * 112;
      const y = 218 + Math.floor(i / 2) * 76;
      const b = scene.add.rectangle(x, y, 210, 66, SEQ_COLORS[i], 0.35).setStrokeStyle(3, SEQ_COLORS[i]).setInteractive({ useHandCursor: true });
      const t = this.txt(x, y, SEQ_NAMES[i], 18, '#ffffff', true).setOrigin(0.5);
      const idx = i;
      b.on('pointerdown', () => this.seqTap(idx));
      sparts.push(b, t);
      this.seqBtns.push(b);
    }
    this.seqLabel = this.txt(W / 2, 348, '', 16, '#ffffff', true).setOrigin(0.5);
    sparts.push(this.seqLabel);
    this.seqC = scene.add.container(0, 0, sparts);

    this.root = scene.add
      .container(0, PANEL_Y, [this.bg, this.title, this.setup, this.punch, this.hint, this.lanc, this.resp, this.pick, this.bite, this.seqC, this.timeBar, this.result])
      .setDepth(30000)
      .setVisible(false);
    scene.input.keyboard?.on('keydown-SPACE', () => this.press());
    scene.input.keyboard?.on('keyup-SPACE', () => this.release());
  }

  private txt(x: number, y: number, s: string, size: number, color: string, bold = false) {
    return this.scene.add.text(x, y, s, { fontFamily: bold ? FONT_BOLD : FONT, fontSize: `${size}px`, color }).setResolution(2);
  }

  start(o: ResistOpts, onDone: (r: ResistResult) => void) {
    this.active = true;
    this.done = onDone;
    this.t = 0;
    this.phase = 'read';
    this.sev = Phaser.Math.Clamp(o.severity, 0, 1);
    this.holding = false;
    const [a, b] = splitJoke(o.text);
    this.title.setText(o.weak ? `PUNTO DEBOLE! ${o.attacker} ha capito come prenderti` : `${o.attacker} ci prova con te`);
    this.title.setColor(o.weak ? '#ff5d7a' : '#ffd166');
    this.bg.setStrokeStyle(o.weak ? 6 : 4, o.weak ? 0xff2d55 : 0xef476f);
    this.setup.setText(a).setVisible(true);
    this.punch.setText(b).setAlpha(a ? 0 : 1).setVisible(true);
    this.punch.setY(a ? 42 + this.setup.height + 8 : 42);
    this.punchAt = a ? Math.min(2.4, 0.6 + a.length * 0.035) : 0;
    this.readLeft = this.punchAt + Math.min(2.6, 0.9 + b.length * 0.03);
    const pool = o.modes.filter((m) => m !== this.lastMode);
    // sul punto debole, le prove più cattive sono più probabili
    const nasty = pool.filter((m) => m === 'sequenza' || m === 'morso' || m === 'conti');
    this.mode = this.forceMode ?? (o.weak && nasty.length && Math.random() < 0.6 ? Phaser.Utils.Array.GetRandom(nasty) : Phaser.Utils.Array.GetRandom(pool.length ? pool : o.modes));
    this.forceMode = null;
    this.lastMode = this.mode;
    this.hint.setText('').setVisible(false);
    for (const c of [this.lanc, this.resp, this.pick, this.bite, this.seqC]) c.setVisible(false);
    this.result.setText('');
    this.timeBar.setVisible(false);
    this.root.setVisible(true).setAlpha(0);
    this.scene.tweens.add({ targets: this.root, alpha: 1, duration: 120 });
  }

  private beginHold() {
    this.phase = 'hold';
    this.t = 0;
    this.setup.setVisible(false);
    this.punch.setY(42);
    this.timeBar.setVisible(true).setScale(1, 1);
    this.hint.setVisible(true);
    const s = this.sev;
    switch (this.mode) {
      case 'lancetta': {
        this.dur = 2.6 - s * 0.6;
        this.speed = 2.1 + s * 3.2 + Math.random() * 0.4;
        this.zw = Phaser.Math.Clamp(0.26 - s * 0.15, 0.1, 0.26);
        this.zc = Phaser.Math.FloatBetween(0.22, 0.78);
        this.zone.setScale(this.zw * 2, 1).setX(W / 2 + (this.zc - 0.5) * this.BW);
        this.zoneCore.setScale(this.zw, 1).setX(W / 2 + (this.zc - 0.5) * this.BW);
        this.hint.setText(`${TAP} quando la lancetta è sul verde`);
        this.lanc.setVisible(true);
        break;
      }
      case 'respiro': {
        this.period = 1.0 - s * 0.4;
        this.breathsNeed = s > 0.55 ? 4 : 3;
        this.dur = this.period * (this.breathsNeed + 0.8);
        this.breaths = [];
        this.hint.setText(`Respira: ${TAP.toLowerCase()} quando il cerchio è pieno (${this.breathsNeed} volte)`);
        this.lungLabel.setText(`0 / ${this.breathsNeed}`);
        this.resp.setVisible(true);
        break;
      }
      case 'pensieri': {
        this.dur = 2.6 - s * 1.0;
        this.hint.setText('Pensa a qualcosa di triste. Presto!');
        const n = s > 0.5 ? 4 : 3;
        const f = Phaser.Utils.Array.Shuffle(FUNNY.slice()).slice(0, n - 1);
        const items = Phaser.Utils.Array.Shuffle([{ s: Phaser.Utils.Array.GetRandom(SAD), ok: true }, ...f.map((x) => ({ s: x, ok: false }))]);
        this.fillOptions(items);
        break;
      }
      case 'conti': {
        this.dur = 3.2 - s * 1.2;
        let q: string;
        let ans: number;
        if (s > 0.5) {
          const a = Phaser.Math.Between(17, 68);
          const b = Phaser.Math.Between(14, 47);
          q = `${a} + ${b}`;
          ans = a + b;
        } else {
          const a = Phaser.Math.Between(3, 9);
          const b = Phaser.Math.Between(3, 9);
          q = `${a} × ${b}`;
          ans = a * b;
        }
        this.hint.setText(`Distraiti coi conti: quanto fa ${q}?`);
        const wrong = new Set<number>();
        while (wrong.size < (s > 0.5 ? 3 : 2)) {
          const w = ans + Phaser.Utils.Array.GetRandom([-10, -2, -1, 1, 2, 10, 3, -3]);
          if (w !== ans && w > 0) wrong.add(w);
        }
        const items = Phaser.Utils.Array.Shuffle([{ s: String(ans), ok: true }, ...[...wrong].map((w) => ({ s: String(w), ok: false }))]);
        this.fillOptions(items);
        break;
      }
      case 'morso': {
        this.dur = 3.4 - s * 0.8;
        this.biteRate = 0.55 + s * 0.55;
        const w = 0.2 - s * 0.09;
        this.biteLo = Phaser.Math.FloatBetween(0.5, 0.86 - w);
        this.biteHi = this.biteLo + w;
        this.biteZone.setX(W / 2 - 200 + 400 * this.biteLo).setScale(w, 1);
        this.biteV = 0;
        this.biteFill.setScale(0.001, 1);
        this.biteLabel.setText('');
        this.hint.setText('Mordi la lingua: TIENI PREMUTO e lascia sul verde');
        this.bite.setVisible(true);
        break;
      }
      case 'sequenza': {
        const len = 3 + Math.round(s * 2);
        this.seq = Array.from({ length: len }, () => Phaser.Math.Between(0, 3));
        this.seqPos = 0;
        this.seqShowing = true;
        const step = 0.5 - s * 0.16;
        this.dur = len * step + 1.2 + len * 0.55;
        this.hint.setText('Concentrati: ripeti la sequenza di colori');
        this.seqLabel.setText('Guarda...');
        this.seqBtns.forEach((b, i) => b.setFillStyle(SEQ_COLORS[i], 0.35));
        this.seq.forEach((c, i) => {
          this.scene.time.delayedCall(i * step * 1000 + 150, () => {
            if (!this.active || this.mode !== 'sequenza') return;
            const b = this.seqBtns[c];
            b.setFillStyle(SEQ_COLORS[c], 1);
            audio.tick(true);
            this.scene.time.delayedCall(step * 700, () => b.setFillStyle(SEQ_COLORS[c], 0.35));
          });
        });
        this.scene.time.delayedCall(len * step * 1000 + 250, () => {
          if (!this.active || this.mode !== 'sequenza') return;
          this.seqShowing = false;
          this.seqLabel.setText(`Ora tocca a te: 0 / ${len}`);
        });
        this.seqC.setVisible(true);
        break;
      }
    }
    audio.tick(true);
  }

  private fillOptions(items: { s: string; ok: boolean }[]) {
    this.opts.forEach((o, i) => {
      const it = items[i];
      o.bg.setVisible(!!it);
      o.t.setVisible(!!it);
      if (!it) return;
      o.ok = it.ok;
      o.t.setText(it.s);
      o.bg.setFillStyle(0x3a2e4d);
    });
    this.pick.setVisible(true);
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
    if (this.mode === 'lancetta') this.needle.setX(W / 2 + (this.lancPos() - 0.5) * this.BW);
    else if (this.mode === 'respiro') this.lung.setScale(this.lungScale());
    else if (this.mode === 'morso' && this.holding) {
      this.biteV += this.biteRate * dt;
      this.biteFill.setScale(Math.min(1, this.biteV), 1);
      if (this.biteV >= 1) return this.finish({ factor: 1.2, label: 'Troppo forte! Ahia... e ridi' });
    }
    if (this.t >= this.dur) {
      if (this.mode === 'respiro' && this.breaths.length) this.scoreBreath();
      else if (this.mode === 'sequenza' && this.seqPos > 0) this.finish({ factor: 0.8, label: 'Sequenza a metà...' });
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
      this.lungLabel.setText(`${this.breaths.length} / ${this.breathsNeed}`);
      this.scene.tweens.add({ targets: this.lungLabel, scale: 1.3, yoyo: true, duration: 90 });
      if (this.breaths.length >= this.breathsNeed) this.scoreBreath();
    } else if (this.mode === 'morso') {
      this.holding = true;
    }
  }

  private release() {
    if (!this.active || this.phase !== 'hold' || this.mode !== 'morso' || !this.holding) return;
    this.holding = false;
    const v = this.biteV;
    if (v >= this.biteLo && v <= this.biteHi) this.finish({ factor: 0.3, label: 'Lingua morsa, faccia seria!' });
    else if (v >= this.biteLo - 0.08 && v <= this.biteHi + 0.08) this.finish({ factor: 0.65, label: 'Quasi...' });
    else this.finish({ factor: 1.15, label: v < this.biteLo ? 'Troppo presto: ti scappa!' : 'Troppo forte!' });
  }

  private scoreBreath() {
    while (this.breaths.length < this.breathsNeed) this.breaths.push(0);
    const avg = this.breaths.reduce((a, b) => a + b, 0) / this.breaths.length;
    if (avg > 0.85) this.finish({ factor: 0.3, label: 'Respiro da monaco!' });
    else if (avg > 0.6) this.finish({ factor: 0.65, label: 'Quasi calmo...' });
    else this.finish({ factor: 1.15, label: 'Fiato corto: ti scappa!' });
  }

  private choose(i: number) {
    if (!this.active || this.phase !== 'hold' || (this.mode !== 'pensieri' && this.mode !== 'conti')) return;
    const o = this.opts[i];
    o.bg.setFillStyle(o.ok ? 0x2d6a4f : 0x9b2335);
    if (this.mode === 'pensieri') {
      if (o.ok) this.finish({ factor: 0.3, label: 'Che tristezza. Funziona!' });
      else this.finish({ factor: 1.3, label: 'Ci hai pensato... e ridi!' });
    } else if (o.ok) this.finish({ factor: 0.3, label: 'Mente fredda!' });
    else this.finish({ factor: 1.25, label: 'Sbagliato... e ti scappa da ridere' });
  }

  private seqTap(i: number) {
    if (!this.active || this.phase !== 'hold' || this.mode !== 'sequenza' || this.seqShowing) return;
    const b = this.seqBtns[i];
    b.setFillStyle(SEQ_COLORS[i], 1);
    this.scene.time.delayedCall(140, () => b.setFillStyle(SEQ_COLORS[i], 0.35));
    if (this.seq[this.seqPos] !== i) {
      const half = this.seqPos >= this.seq.length / 2;
      return this.finish({ factor: half ? 0.8 : 1.2, label: 'Colore sbagliato: concentrazione persa!' });
    }
    this.seqPos++;
    audio.tick(true);
    this.seqLabel.setText(`Ora tocca a te: ${this.seqPos} / ${this.seq.length}`);
    if (this.seqPos >= this.seq.length) this.finish({ factor: 0.3, label: 'Memoria d\'acciaio!' });
  }

  private finish(r: ResistResult) {
    if (!this.active) return;
    this.active = false;
    this.holding = false;
    for (const c of [this.lanc, this.resp, this.bite, this.seqC]) c.setVisible(false);
    this.hint.setVisible(false);
    this.timeBar.setVisible(false);
    this.result.setText(r.label).setScale(0.6);
    this.scene.tweens.add({ targets: this.result, scale: 1, duration: 200, ease: 'Back.Out' });
    const keepPick = this.mode === 'pensieri' || this.mode === 'conti';
    if (!keepPick) this.pick.setVisible(false);
    this.scene.time.delayedCall(keepPick ? 900 : 750, () => {
      if (!this.active) {
        this.root.setVisible(false);
        this.pick.setVisible(false);
      }
    });
    const cb = this.done;
    this.done = undefined;
    cb?.(r);
  }
}

import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { SPECIES_LABEL, type Style, STYLE_COLOR, STYLE_LABEL, TEMPER } from '../data/characters';
import type { Contestant } from '../entities/Contestant';
import { FONT, FONT_BOLD, H, hiDpi, OX, PANEL_Y, TOP, W, WIDE } from '../layout';
import { areaOf } from '../systems/iso';
import { Delivery } from '../ui/Delivery';
import type { ActionId } from '../ui/events';
import { LastChance } from '../ui/LastChance';
import { Perform } from '../ui/Perform';
import { Resist } from '../ui/Resist';
import { Stare } from '../ui/Stare';
import type { GameScene } from './GameScene';

interface Btn {
  id: ActionId;
  w: number;
  cont: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  accent: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  sub: Phaser.GameObjects.Text;
  badge: Phaser.GameObjects.Text;
  cool: Phaser.GameObjects.Rectangle;
}

const BTN_H = 66;
const C = {
  panel: 0x17111f,
  card: 0x221a2e,
  line: 0x3a2e4d,
  dim: '#9a8fae',
  text: '#ffffff',
  gold: '#ffd166',
  cyan: '#7ff6ff',
};

const meterColor = (v: number) => (v < 0.45 ? 0x80ed99 : v < 0.72 ? 0xffd166 : 0xef476f);
const stageName = (m: number) => (m >= 72 ? 'sta per crollare' : m >= 45 ? 'trattiene' : 'serio');

/** Tutta l'interfaccia, sopra la stanza: non zooma e non scorre. */
export class UIScene extends Phaser.Scene {
  gs!: GameScene;
  ready = false;
  resist!: Resist;
  delivery!: Delivery;
  stare!: Stare;
  lastChance!: LastChance;
  perform!: Perform;
  private vignette!: Phaser.GameObjects.Graphics;
  private joyG!: Phaser.GameObjects.Graphics;
  // barra in alto
  private nameT!: Phaser.GameObjects.Text;
  private areaT!: Phaser.GameObjects.Text;
  private bar!: Phaser.GameObjects.Graphics;
  private face!: Phaser.GameObjects.Graphics;
  private faceStage = -1;
  private stageT!: Phaser.GameObjects.Text;
  private countT!: Phaser.GameObjects.Text;
  private timeT!: Phaser.GameObjects.Text;
  private soundT!: Phaser.GameObjects.Text;
  private selfT!: Phaser.GameObjects.Text;
  // pannello
  private feedChip!: Phaser.GameObjects.Rectangle;
  private feedWho!: Phaser.GameObjects.Text;
  private feedText!: Phaser.GameObjects.Text;
  private ticker!: Phaser.GameObjects.Text;
  private tCard!: Phaser.GameObjects.Container;
  private tPortrait!: Phaser.GameObjects.Image;
  private tName!: Phaser.GameObjects.Text;
  private tInfo!: Phaser.GameObjects.Text;
  private tBar!: Phaser.GameObjects.Graphics;
  private tStage!: Phaser.GameObjects.Text;
  private tWeak!: Phaser.GameObjects.Text;
  private tImm!: Phaser.GameObjects.Text;
  private tEmpty!: Phaser.GameObjects.Text;
  private tId = '';
  private banner!: Phaser.GameObjects.Text;
  private buttons: Btn[] = [];
  private feedPrio = 0;
  private feedUntil = 0;
  private tut?: Phaser.GameObjects.Container;
  private outPanel?: Phaser.GameObjects.Container;
  // solo desktop: elenco dei concorrenti nella colonna di destra
  private roster: {
    c: Contestant;
    bg: Phaser.GameObjects.Rectangle;
    dot: Phaser.GameObjects.Arc;
    name: Phaser.GameObjects.Text;
    info: Phaser.GameObjects.Text;
    g: Phaser.GameObjects.Graphics;
  }[] = [];
  private rosterT = 0;

  constructor() {
    super('ui');
  }

  create() {
    hiDpi(this, OX);
    this.ready = false;
    this.buttons = [];
    this.feedPrio = 0;
    this.feedUntil = 0;
    this.faceStage = -1;
    this.tId = '';
    this.gs = this.scene.get('game') as GameScene;

    this.roster = [];
    this.rosterT = 0;
    if (WIDE) {
      // separatore tra stanza e colonna dei comandi
      this.add.rectangle(-3, 0, 3, H, C.line).setOrigin(0);
      this.add.rectangle(0, TOP, W, PANEL_Y - TOP, 0x120e18).setOrigin(0);
    }
    this.buildTopBar();
    this.buildPanel();
    if (WIDE) this.buildKeys();

    this.banner = this.add
      .text(WIDE ? -OX / 2 : W / 2, WIDE ? 150 : TOP + 70, '', {
        fontFamily: FONT_BOLD,
        fontSize: '28px',
        color: C.gold,
        stroke: '#000000',
        strokeThickness: 7,
        align: 'center',
        wordWrap: { width: (WIDE ? OX : W) - 40 },
      })
      .setOrigin(0.5)
      .setDepth(26000)
      .setAlpha(0)
      .setResolution(2);

    this.resist = new Resist(this);
    this.delivery = new Delivery(this);
    this.stare = new Stare(this);
    this.lastChance = new LastChance(this);
    this.perform = new Perform(this);
    this.joyG = this.add.graphics().setDepth(24500);
    this.vignette = this.add.graphics().setDepth(25000).setAlpha(0);
    for (let i = 0; i < 14; i++) {
      this.vignette.lineStyle(4, 0xef476f, 0.5 * (1 - i / 14));
      if (WIDE) this.vignette.strokeRect(-OX + 2 + i * 4, 2 + i * 4, OX - 4 - i * 8, H - 4 - i * 8);
      else this.vignette.strokeRect(2 + i * 4, TOP + 2 + i * 4, W - 4 - i * 8, PANEL_Y - TOP - 4 - i * 8);
    }
    this.ready = true;

    let seen = false;
    try {
      seen = localStorage.getItem('fs-tut5') === '1';
    } catch {
      /* niente */
    }
    if (!seen) this.showTutorial();
  }

  private txt(x: number, y: number, s: string, size: number, color: string, bold = false) {
    return this.add.text(x, y, s, { fontFamily: bold ? FONT_BOLD : FONT, fontSize: `${size}px`, color }).setResolution(2);
  }

  // ------------------------------------------------------------ costruzione

  private buildTopBar() {
    this.add.rectangle(0, 0, W, TOP, 0x0f0b15).setOrigin(0);
    this.add.rectangle(0, TOP - 2, W, 2, C.line).setOrigin(0);
    this.face = this.add.graphics();
    this.nameT = this.txt(58, 7, '', 14, C.cyan, true);
    this.areaT = this.txt(58, 7, '', 12, C.dim);
    this.bar = this.add.graphics();
    this.stageT = this.txt(58 + 92, 42, '', 11, C.text, true).setOrigin(0.5);
    this.countT = this.txt(W - 12, 8, '', 14, C.text, true).setOrigin(1, 0);
    this.timeT = this.txt(W - 12, 32, '', 13, C.dim).setOrigin(1, 0);
    this.add.rectangle(0, 58, W, 1, C.line).setOrigin(0);
    this.selfT = this.txt(12, 64, '', 12, C.dim);

    const help = this.add.circle(W - 186, 30, 17, 0x2b2238).setStrokeStyle(2, 0xffd166).setInteractive({ useHandCursor: true });
    this.txt(W - 186, 30, '?', 18, C.gold, true).setOrigin(0.5);
    help.on('pointerdown', () => this.showTutorial());
    const snd = this.add.rectangle(W - 134, 30, 60, 28, 0x2b2238).setStrokeStyle(2, 0x56cfe1).setInteractive({ useHandCursor: true });
    this.soundT = this.txt(W - 134, 30, '', 11, C.text, true).setOrigin(0.5);
    const sndLabel = () => this.soundT.setText(['AUDIO', 'MUSICA', 'MUTO'][audio.mode]);
    sndLabel();
    snd.on('pointerdown', () => {
      audio.unlock();
      const m = audio.cycleMode();
      sndLabel();
      audio.click();
      this.gs.feed('Audio', ['Audio completo: musica, effetti e voce.', 'Musica ed effetti, senza voce.', 'Audio spento.'][m], 0x56cfe1, 1, 2000);
    });
    this.input.on('pointerdown', () => audio.unlock());
  }

  private buildPanel() {
    this.add.rectangle(0, PANEL_Y, W, H - PANEL_Y, C.panel).setOrigin(0);
    this.add.rectangle(0, PANEL_Y, W, 2, C.line).setOrigin(0);

    // sottotitoli: chi parla in un'etichetta colorata, poi il testo
    this.feedChip = this.add.rectangle(12, PANEL_Y + 10, 10, 22, 0xffd166).setOrigin(0);
    this.feedWho = this.txt(20, PANEL_Y + 13, '', 13, '#120e18', true);
    this.feedText = this.txt(12, PANEL_Y + 38, '', 17, C.text).setWordWrapWidth(W - 24).setLineSpacing(2).setMaxLines(3);
    this.ticker = this.txt(12, PANEL_Y + 112, '', 12, C.dim).setWordWrapWidth(W - 24).setMaxLines(1);

    // scheda del bersaglio
    const cy = PANEL_Y + 134;
    const card = this.add.rectangle(0, 0, W - 24, 70, C.card).setOrigin(0).setStrokeStyle(1, C.line);
    const ring = this.add.circle(36, 35, 27, 0x120e18).setStrokeStyle(2, 0xffd166);
    this.tPortrait = this.add.image(36, 46, '__DEFAULT').setScale(0.42);
    const mask = this.make.graphics({ x: 0, y: 0 }, false);
    mask.fillCircle(12 + 36, cy + 35, 26);
    this.tPortrait.setMask(mask.createGeometryMask());
    this.tName = this.txt(72, 8, '', 15, C.text, true);
    this.tInfo = this.txt(72, 28, '', 11, C.dim).setWordWrapWidth(220).setMaxLines(1);
    this.tBar = this.add.graphics();
    this.tStage = this.txt(W - 36, 8, '', 11, C.gold, true).setOrigin(1, 0);
    this.tWeak = this.txt(72, 50, '', 11, C.text, true);
    this.tImm = this.txt(250, 50, '', 11, C.text, true);
    this.tEmpty = this.txt((W - 24) / 2, 35, '', 14, C.dim).setOrigin(0.5);
    this.tCard = this.add.container(12, cy, [card, ring, this.tPortrait, this.tName, this.tInfo, this.tBar, this.tStage, this.tWeak, this.tImm, this.tEmpty]);

    // pulsanti: 3 stili di battuta sopra, 4 azioni sotto
    const rows: ActionId[][] = [
      ['s0', 's1', 's2'],
      ['faccia', 'imitazione', 'sguardo', 'extra'],
    ];
    rows.forEach((row, r) => {
      const gap = 8;
      const bw = (W - 24 - gap * (row.length - 1)) / row.length;
      row.forEach((id, i) => {
        const x = 12 + bw / 2 + i * (bw + gap);
        const y = H - 12 - BTN_H / 2 - (1 - r) * (BTN_H + 8);
        const bg = this.add.rectangle(0, 0, bw, BTN_H, 0x2b2238).setStrokeStyle(2, 0xffffff);
        bg.setInteractive({ useHandCursor: true });
        const accent = this.add.rectangle(-bw / 2, 0, 5, BTN_H, 0xffffff).setOrigin(0, 0.5);
        const label = this.txt(0, -8, '', r === 0 ? 16 : 15, C.text, true).setOrigin(0.5).setAlign('center');
        const sub = this.txt(0, 15, '', 11, '#d6cfe4').setOrigin(0.5);
        const badge = this.txt(bw / 2 - 4, -BTN_H / 2 + 3, '', 9, '#120e18', true).setOrigin(1, 0).setPadding(4, 2, 4, 2);
        const cool = this.add.rectangle(-bw / 2, 0, bw, BTN_H, 0x000000, 0.5).setOrigin(0, 0.5).setVisible(false);
        const cont = this.add.container(x, y, [bg, accent, label, sub, cool, badge]);
        bg.on('pointerdown', () => {
          this.tweens.add({ targets: cont, scale: 0.94, yoyo: true, duration: 70 });
          this.gs.playerAct(id);
        });
        this.buttons.push({ id, w: bw, cont, bg, accent, label, sub, badge, cool });
      });
    });
  }

  // ------------------------------------------------------------ tutorial

  showTutorial() {
    if (this.tut) return;
    this.gs.scene.pause();
    const tx = WIDE ? -OX / 2 : 0; // al centro dello schermo
    const bg = this.add.rectangle(-tx - OX, 0, W + OX, H, 0x0c0912, 0.97).setOrigin(0).setInteractive();
    const title = this.txt(W / 2, 56, 'Come si gioca', 32, C.gold, true).setOrigin(0.5);
    const steps = [
      WIDE
        ? ['Muoviti', 'WASD o frecce per camminare, tieni premuto Shift per correre. Oppure clicca un punto della stanza per andarci. Clicca divani, armadio, frigo, pianoforte, jukebox e PALCO per usarli.']
        : ['Muoviti', 'Trascina il dito sulla stanza: è un joystick (trascina lontano per correre). Oppure tocca un punto per andarci. Tocca divani, armadio, frigo, pianoforte, jukebox e PALCO per usarli.'],
      WIDE
        ? ['Fai ridere', 'Clicca un concorrente (nella stanza o nell\'elenco a destra), poi un pulsante o i tasti 1-7. Il verde "PUNTO DEBOLE" ti dice lo stile giusto.']
        : ['Fai ridere', 'Premi un pulsante: vai dal bersaglio e attacchi. Il verde "PUNTO DEBOLE" ti dice lo stile giusto.'],
      ['Tempo comico', `Dopo la preparazione, ${WIDE ? 'premi SPAZIO' : 'tocca'} quando i cerchi combaciano. Insisti sullo stesso bersaglio per la combo.`],
      ['Sguardo', 'Sfida di sguardi: tocca a ogni battito. Se sei preciso cede lui, se sbagli rischi tu.'],
      ['Resisti', 'Anche tu hai un punto debole segreto: quando lo scopri, lo scoprono tutti. Chi ti punta ha un punto esclamativo rosso: scappa o supera la prova.'],
      ['Regole', 'Prima risata: cartellino giallo. Seconda: fuori. Da eliminato puoi rientrare come ospite.'],
    ];
    const parts: Phaser.GameObjects.GameObject[] = [bg, title];
    let y = 100;
    for (const [head, text] of steps) {
      const h = this.txt(28, y, head.toUpperCase(), 12, C.gold, true);
      const t = this.txt(28, y + 17, text, 17, C.text).setWordWrapWidth(W - 56).setLineSpacing(2);
      parts.push(h, t);
      y += t.height + 34;
    }
    const btn = this.add.rectangle(W / 2, H - 78, W - 60, 76, 0xef476f).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
    const bt = this.txt(W / 2, H - 78, 'Si gioca!', 26, C.text, true).setOrigin(0.5);
    parts.push(btn, bt);
    this.tut = this.add.container(tx, 0, parts).setDepth(40000);
    btn.on('pointerdown', () => {
      try {
        localStorage.setItem('fs-tut5', '1');
      } catch {
        /* niente */
      }
      this.tut?.destroy();
      this.tut = undefined;
      audio.unlock();
      this.gs.scene.resume();
    });
  }

  private showBanner(text: string, color: string) {
    this.tweens.killTweensOf(this.banner);
    this.banner.setText(text).setColor(color).setAlpha(0).setScale(0.7);
    this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 200, ease: 'Back.Out' });
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 1900, duration: 400 });
  }

  // ------------------------------------------------------------ aggiornamento

  update(time: number, delta: number) {
    const gs = this.gs;
    if (!gs || !gs.player || !this.ready) return;
    const dt = Math.min(0.1, delta / 1000);
    this.resist.update(dt);
    this.delivery.update(dt);
    this.stare.update(dt);
    this.lastChance.update(dt);
    this.perform.update(dt);

    const me = gs.player;
    const pm = me.isGuest ? 0 : me.meter;
    const want =
      this.resist.active || this.lastChance.active
        ? 0.85 + 0.15 * Math.sin(time / 120)
        : pm > 70
          ? 0.25 + 0.25 * Math.abs(Math.sin(time / 300))
          : 0;
    this.vignette.setAlpha(Phaser.Math.Linear(this.vignette.alpha, want, 0.15));

    for (const e of gs.uiEvents.splice(0)) {
      if (e.type === 'ticker') this.ticker.setText(e.text);
      else if (e.type === 'banner') this.showBanner(e.text, e.color);
      else if (e.type === 'out') this.showOut(e.canReenter);
      else if (e.prio >= this.feedPrio || time > this.feedUntil) {
        this.feedPrio = e.prio;
        this.feedUntil = time + e.ms;
        this.feedWho.setText(e.who.toUpperCase());
        this.feedChip.setFillStyle(e.color).setSize(this.feedWho.width + 16, 22);
        this.feedText.setText(e.text).setAlpha(1);
      }
    }
    if (time > this.feedUntil) {
      this.feedPrio = 0;
      this.feedText.setAlpha(0.5);
    }

    // joystick virtuale
    const j = gs.joy;
    this.joyG.clear();
    if (j.active) {
      const vx = j.x - j.x0;
      const vy = j.y - j.y0;
      const len = Math.hypot(vx, vy);
      const k = len > 56 ? 56 / len : 1;
      const run = len > 70;
      const x0 = j.x0 - OX;
      this.joyG.fillStyle(0x000000, 0.25);
      this.joyG.fillCircle(x0, j.y0, 58);
      this.joyG.lineStyle(3, run ? 0xffd166 : 0x00e5ff, 0.7);
      this.joyG.strokeCircle(x0, j.y0, 58);
      this.joyG.fillStyle(run ? 0xffd166 : 0x00e5ff, 0.85);
      this.joyG.fillCircle(x0 + vx * k, j.y0 + vy * k, 24);
    }
    this.updateTopBar(gs, me);
    this.updateTarget(gs, me);
    this.updateButtons(gs, me);
    if (WIDE) {
      this.rosterT -= dt;
      if (this.rosterT <= 0) {
        this.rosterT = 0.25;
        this.updateRoster(gs);
      }
    }
  }

  /** Faccina che riassume come stai: serio, trattieni, stai per crollare. */
  private drawFace(stage: number) {
    if (stage === this.faceStage) return;
    this.faceStage = stage;
    const g = this.face;
    g.clear();
    const x = 30;
    const y = 32;
    const col = [0x80ed99, 0xffd166, 0xef476f, 0xffd166][stage];
    g.fillStyle(col);
    g.fillCircle(x, y, 19);
    g.fillStyle(0x1b1b1b);
    if (stage === 3) {
      // ospite: occhiali da sole
      g.fillRoundedRect(x - 12, y - 6, 10, 7, 3);
      g.fillRoundedRect(x + 2, y - 6, 10, 7, 3);
      g.lineStyle(2, 0x1b1b1b);
      g.beginPath();
      g.arc(x, y + 4, 6, Math.PI * 0.15, Math.PI * 0.85);
      g.strokePath();
      return;
    }
    g.fillCircle(x - 6, y - 4, 2.4);
    g.fillCircle(x + 6, y - 4, 2.4);
    g.lineStyle(2.4, 0x1b1b1b);
    if (stage === 0) g.lineBetween(x - 6, y + 7, x + 6, y + 7);
    else if (stage === 1) {
      g.beginPath();
      g.moveTo(x - 7, y + 7);
      g.lineTo(x - 3, y + 5);
      g.lineTo(x + 1, y + 8);
      g.lineTo(x + 6, y + 5);
      g.strokePath();
      g.fillStyle(0xff5d8f, 0.6);
      g.fillCircle(x - 11, y + 3, 3);
      g.fillCircle(x + 11, y + 3, 3);
    } else {
      g.beginPath();
      g.arc(x, y + 3, 7, Math.PI * 0.1, Math.PI * 0.9);
      g.strokePath();
      g.fillStyle(0x9ad1ff);
      g.fillCircle(x + 14, y - 8, 3);
    }
  }

  private updateTopBar(gs: GameScene, me: Contestant) {
    const g = this.bar;
    g.clear();
    const bx = 58;
    const bw = 184;
    this.countT.setText(`${gs.alive(true).length} in gara`);
    this.areaT.setX(this.nameT.x + this.nameT.width + 8).setY(9);
    if (me.isGuest) {
      this.drawFace(3);
      this.nameT.setText('OSPITE').setColor(C.gold);
      this.areaT.setText(areaOf(me.tx).name);
      const left = Math.max(0, gs.guestLeft);
      g.fillStyle(0x2a2233);
      g.fillRoundedRect(bx, 34, bw, 16, 8);
      g.fillStyle(0xffd166);
      g.fillRoundedRect(bx, 34, Math.max(10, (bw * left) / 60), 16, 8);
      this.stageT.setText(`${Math.ceil(left)} s`).setX(bx + bw / 2);
      this.timeT.setText('far ridere e basta');
      this.selfT.setText('Da ospite non puoi ridere: pensa solo a far ridere.').setColor(C.gold);
      return;
    }
    const v = Phaser.Math.Clamp(me.meter / 100, 0, 1);
    this.drawFace(me.meter >= 72 ? 2 : me.meter >= 45 ? 1 : 0);
    this.nameT.setText(me.def.name).setColor(C.cyan);
    this.areaT.setText(areaOf(me.tx).name);
    g.fillStyle(0x2a2233);
    g.fillRoundedRect(bx, 34, bw, 16, 8);
    // tacche delle soglie
    g.fillStyle(meterColor(v));
    g.fillRoundedRect(bx, 34, Math.max(10, bw * v), 16, 8);
    g.fillStyle(0xffffff, 0.35);
    g.fillRect(bx + bw * 0.45, 34, 2, 16);
    g.fillRect(bx + bw * 0.72, 34, 2, 16);
    this.stageT.setText(stageName(me.meter)).setX(bx + bw / 2);
    // cartellini gialli
    for (let i = 0; i < 2; i++) {
      const x = bx + bw + 14 + i * 18;
      g.fillStyle(i < me.warnings ? 0xffd60a : 0x3a3344);
      g.fillRoundedRect(x, 28, 13, 19, 2);
      if (i < me.warnings) {
        g.fillStyle(0xffffff, 0.35);
        g.fillRect(x + 2, 30, 3, 15);
      }
    }
    const m = Math.floor(gs.elapsed / 60);
    const s = Math.floor(gs.elapsed % 60);
    this.timeT.setText(`${m}:${s.toString().padStart(2, '0')}`);
    const total = me.def.weaks?.length ?? 1;
    const known = [...me.knownWeak].map((s) => STYLE_LABEL[s]);
    const weak = [...known, ...Array(Math.max(0, total - known.length)).fill('???')].join(', ');
    const imm = me.strongKnown && me.def.strongVs ? STYLE_LABEL[me.def.strongVs] : '???';
    this.selfT.setText(`${total > 1 ? 'PUNTI DEBOLI' : 'PUNTO DEBOLE'}: ${weak}   IMMUNE: ${imm}`).setColor(known.length ? '#ff8fa3' : C.dim);
  }

  private updateTarget(gs: GameScene, me: Contestant) {
    const t = gs.currentTarget();
    const g = this.tBar;
    g.clear();
    const show = !!t && me.alive;
    for (const o of [this.tPortrait, this.tName, this.tInfo, this.tStage, this.tWeak, this.tImm]) o.setVisible(show);
    this.tEmpty.setText(show ? '' : me.alive ? 'Nessun bersaglio' : 'Sei fuori...');
    if (!t || !show) return;
    if (t.def.id !== this.tId || this.tPortrait.texture.key !== t.sprite.texture.key) {
      this.tId = t.def.id;
      this.tPortrait.setTexture(t.sprite.texture.key).setCrop(0, 0, 96, 130);
    }
    this.tName.setText(`${t.short}  ${t.def.nick}`);
    this.tInfo.setText(`${SPECIES_LABEL[t.def.look.species]} · ${TEMPER[t.def.temper].label.toLowerCase()} · ${t.warnings ? 'già ammonito' : 'nessun cartellino'}`);
    const v = Phaser.Math.Clamp(t.meter / 100, 0, 1);
    const bx = 300;
    const bw = W - 24 - bx - 12;
    g.fillStyle(0x120e18);
    g.fillRoundedRect(bx, 30, bw, 10, 5);
    g.fillStyle(meterColor(v));
    g.fillRoundedRect(bx, 30, Math.max(6, bw * v), 10, 5);
    this.tStage.setText(stageName(t.meter).toUpperCase()).setColor(t.meter >= 72 ? '#ef476f' : t.meter >= 45 ? C.gold : '#80ed99');
    const weak = t.weakKnown && t.def.weakTo ? STYLE_LABEL[t.def.weakTo] : '???';
    const imm = t.strongKnown && t.def.strongVs ? STYLE_LABEL[t.def.strongVs] : '???';
    this.tWeak.setText(`DEBOLE: ${weak}`).setColor(t.weakKnown ? '#80ed99' : C.dim);
    this.tImm.setText(`IMMUNE: ${imm}`).setColor(t.strongKnown ? '#ff8fa3' : C.dim);
  }

  private updateButtons(gs: GameScene, me: Contestant) {
    const ready = gs.playerReady();
    const t = gs.currentTarget();
    const cdFrac = Phaser.Math.Clamp(gs.playerCd / 2.4, 0, 1);
    const hint = (st: Style | null) => {
      if (!t || !st) return null;
      if (t.weakKnown && t.def.weakTo === st) return { text: 'PUNTO DEBOLE', bg: '#80ed99' };
      if (t.strongKnown && t.def.strongVs === st) return { text: 'IMMUNE', bg: '#8d99ae' };
      return null;
    };
    for (const b of this.buttons) {
      let label = '';
      let sub = '';
      let color = 0xffffff;
      let on = ready;
      let st: Style | null = null;
      if (b.id === 's0' || b.id === 's1' || b.id === 's2') {
        st = gs.offered[Number(b.id[1])];
        label = STYLE_LABEL[st];
        sub = 'battuta';
        color = STYLE_COLOR[st];
      } else if (b.id === 'faccia') {
        label = 'Faccia';
        sub = 'smorfia';
        color = 0xef6f6c;
      } else if (b.id === 'imitazione') {
        label = 'Imita';
        sub = 'imitazione';
        color = 0xb388eb;
        st = 'imitatore';
      } else if (b.id === 'sguardo') {
        label = 'Sguardo';
        sub = 'sfida a ritmo';
        color = 0x56cfe1;
      } else if (me.holding) {
        label = 'Oggetto';
        sub = me.holding.name;
        color = 0xffd166;
      } else if (gs.gen.hasTormentone(me.def.id)) {
        label = 'Tormentone';
        sub = 'riprendila';
        color = 0xff70a6;
      } else {
        label = 'Oggetto';
        sub = 'nessuno';
        color = 0x6c6480;
        on = false;
      }
      b.label.setText(label);
      b.sub.setText(sub);
      const dark = Phaser.Display.Color.ValueToColor(color).darken(55).color;
      b.bg.setFillStyle(on ? dark : 0x1d1726);
      b.bg.setStrokeStyle(2, color, on ? 0.9 : 0.25);
      b.accent.setFillStyle(color, on ? 1 : 0.3);
      b.label.setAlpha(on ? 1 : 0.5);
      b.sub.setAlpha(on ? 1 : 0.4);
      // ricarica: un velo che si ritira
      b.cool.setVisible(gs.playerCd > 0 && !me.laughing).setScale(cdFrac, 1);
      const h = hint(st);
      if (h) b.badge.setText(h.text).setBackgroundColor(h.bg).setVisible(true);
      else b.badge.setVisible(false);
    }
  }

  // ------------------------------------------------------------ desktop

  /** Tasti 1-7 per i pulsanti, con l'etichetta del tasto sul pulsante. */
  private buildKeys() {
    const names = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN'];
    this.buttons.forEach((b, i) => {
      const k = this.txt(-b.w / 2 + 10, -BTN_H / 2 + 4, String(i + 1), 10, '#9a8fae', true);
      b.cont.add(k);
      this.input.keyboard?.on(`keydown-${names[i]}`, () => {
        if (this.tut || !b.bg.input?.enabled) return;
        this.tweens.add({ targets: b.cont, scale: 0.94, yoyo: true, duration: 70 });
        this.gs.playerAct(b.id);
      });
    });
    this.input.keyboard?.on('keydown-H', () => this.showTutorial());
  }

  /** Elenco dei concorrenti: chi è in gara, quanto sta per ridere, i cartellini. Cliccabile. */
  private updateRoster(gs: GameScene) {
    const list = gs.cast.filter((c) => !c.isGuest);
    const x0 = 12;
    const y0 = TOP + 40;
    const rw = W - 24;
    if (this.roster.length !== list.length || this.roster.some((r, i) => r.c !== list[i])) {
      for (const r of this.roster) for (const o of [r.bg, r.dot, r.name, r.info, r.g]) o.destroy();
      this.roster = [];
      if (!this.children.getByName('rosterHead')) {
        this.txt(x0, TOP + 12, 'CONCORRENTI', 12, C.gold, true).setName('rosterHead');
        this.txt(W - 12, TOP + 13, 'clicca per scegliere il bersaglio', 11, C.dim).setOrigin(1, 0);
      }
      const rh = Math.min(40, Math.floor((PANEL_Y - y0 - 8) / Math.max(1, list.length)));
      list.forEach((c, i) => {
        const y = y0 + i * rh;
        const bg = this.add.rectangle(x0, y, rw, rh - 4, C.card).setOrigin(0).setStrokeStyle(1, C.line);
        bg.setInteractive({ useHandCursor: true });
        bg.on('pointerdown', () => {
          if (c.isPlayer || !c.alive || c.hidden) return;
          audio.click();
          gs.select(c);
        });
        const dot = this.add.circle(x0 + 14, y + (rh - 4) / 2, 6, c.styleColor);
        const name = this.txt(x0 + 28, y + (rh - 4) / 2, '', 14, C.text, true).setOrigin(0, 0.5);
        const info = this.txt(x0 + rw - 10, y + (rh - 4) / 2, '', 11, C.dim).setOrigin(1, 0.5);
        const g = this.add.graphics();
        this.roster.push({ c, bg, dot, name, info, g });
      });
    }
    const t = gs.currentTarget();
    for (const r of this.roster) {
      const c = r.c;
      const y = r.bg.y;
      const h = r.bg.height;
      const isT = c === t;
      r.bg.setFillStyle(c.isPlayer ? 0x1d2a3a : C.card).setStrokeStyle(isT ? 2 : 1, isT ? 0xffd166 : C.line);
      r.bg.setAlpha(c.alive ? 1 : 0.45);
      r.name.setText(c.isPlayer ? `${c.def.name} (TU)` : c.short).setColor(c.isPlayer ? C.cyan : isT ? C.gold : C.text);
      r.info.setText(!c.alive ? 'FUORI' : c.hidden ? 'nascosto' : areaOf(c.tx).name);
      // barra della risata e cartellini
      r.g.clear();
      if (!c.alive) continue;
      const bx = x0 + 230;
      const bw = 120;
      const v = Phaser.Math.Clamp(c.meter / 100, 0, 1);
      r.g.fillStyle(0x2a2233);
      r.g.fillRoundedRect(bx, y + h / 2 - 5, bw, 10, 5);
      r.g.fillStyle(meterColor(v));
      r.g.fillRoundedRect(bx, y + h / 2 - 5, Math.max(6, bw * v), 10, 5);
      for (let i = 0; i < 2; i++) {
        r.g.fillStyle(i < c.warnings ? 0xffd60a : 0x3a3344);
        r.g.fillRoundedRect(bx + bw + 10 + i * 12, y + h / 2 - 7, 8, 14, 2);
      }
    }
  }

  // ------------------------------------------------------------ eliminato

  /** Sei fuori: rientra come ospite, guarda la fine da spettatore o vai al risultato. */
  private showOut(canReenter: boolean) {
    this.outPanel?.destroy();
    const ph = H - PANEL_Y;
    const bg = this.add.rectangle(0, 0, W, ph, C.panel, 1).setOrigin(0).setStrokeStyle(3, 0xffd166).setInteractive();
    const t1 = this.txt(W / 2, 30, 'Sei fuori dalla stanza', 24, '#ef476f', true).setOrigin(0.5);
    const t2 = this.txt(
      W / 2,
      70,
      canReenter
        ? 'Puoi rientrare come ospite per 60 secondi,\noppure vedere chi vince.'
        : 'La gara continua senza di te: guarda chi vince.',
      15,
      '#dddddd',
    )
      .setOrigin(0.5)
      .setAlign('center');
    const parts: Phaser.GameObjects.GameObject[] = [bg, t1, t2];
    const close = () => {
      this.outPanel?.destroy();
      this.outPanel = undefined;
    };
    let y = 140;
    const mk = (label: string, sub: string, color: number, fn: () => void) => {
      const b = this.add.rectangle(W / 2, y, W - 60, 66, color).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
      const l = this.txt(W / 2, y - 9, label, 20, C.text, true).setOrigin(0.5);
      const d = this.txt(W / 2, y + 15, sub, 12, '#eeeeee').setOrigin(0.5);
      b.on('pointerdown', () => {
        audio.click();
        fn();
      });
      parts.push(b, l, d);
      y += 78;
    };
    if (canReenter)
      mk('Chiedi di rientrare', 'ospite per 60 secondi: fai ridere e basta', 0xef476f, () => {
        close();
        this.gs.requestReentry();
      });
    mk('Guarda fino alla fine', 'la partita va avanti veloce finché qualcuno vince', 0x1d6f7a, () => {
      close();
      this.gs.spectate();
      this.showSpectatorBar();
    });
    mk('Vai al risultato', 'vince chi ha meno cartellini adesso', 0x3a2e4d, () => {
      close();
      this.gs.endGame(true);
    });
    this.outPanel = this.add.container(0, PANEL_Y, parts).setDepth(31000);
  }

  /** Mentre guardi da spettatore: una barra con il pulsante per saltare alla fine. */
  private showSpectatorBar() {
    this.outPanel?.destroy();
    const ph = H - PANEL_Y;
    const bg = this.add.rectangle(0, ph - 96, W, 96, 0x0f0b15, 0.96).setOrigin(0).setStrokeStyle(2, 0x56cfe1).setInteractive();
    const t = this.txt(16, ph - 82, 'SPETTATORE · velocità x2.5', 13, '#56cfe1', true);
    const b = this.add.rectangle(W / 2, ph - 38, W - 60, 50, 0x3a2e4d).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
    const l = this.txt(W / 2, ph - 38, 'Vai subito al risultato', 18, C.text, true).setOrigin(0.5);
    b.on('pointerdown', () => {
      audio.click();
      this.outPanel?.destroy();
      this.outPanel = undefined;
      this.gs.endGame(true);
    });
    this.outPanel = this.add.container(0, PANEL_Y, [bg, t, b, l]).setDepth(31000);
  }
}

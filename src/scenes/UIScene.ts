import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { areaOf } from '../systems/iso';
import { SPECIES_LABEL, STYLE_COLOR, STYLE_LABEL } from '../data/characters';
import { FONT, FONT_BOLD, H, hiDpi, PANEL_Y, TOP, W } from '../layout';
import type { ActionId } from '../ui/events';
import { Delivery } from '../ui/Delivery';
import { Resist } from '../ui/Resist';
import type { GameScene } from './GameScene';

interface Btn {
  id: ActionId;
  cont: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
  sub: Phaser.GameObjects.Text;
}

const BTN_H = 72;

/** Tutta l'interfaccia, sopra la stanza: non zooma e non scorre. */
export class UIScene extends Phaser.Scene {
  gs!: GameScene;
  ready = false;
  resist!: Resist;
  delivery!: Delivery;
  private vignette!: Phaser.GameObjects.Graphics;
  private nameT!: Phaser.GameObjects.Text;
  private bar!: Phaser.GameObjects.Graphics;
  private countT!: Phaser.GameObjects.Text;
  private timeT!: Phaser.GameObjects.Text;
  private feedWho!: Phaser.GameObjects.Text;
  private feedText!: Phaser.GameObjects.Text;
  private ticker!: Phaser.GameObjects.Text;
  private target!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private buttons: Btn[] = [];
  private feedPrio = 0;
  private feedUntil = 0;
  private tut?: Phaser.GameObjects.Container;
  private outPanel?: Phaser.GameObjects.Container;
  private soundT!: Phaser.GameObjects.Text;

  constructor() {
    super('ui');
  }

  create() {
    hiDpi(this);
    this.ready = false;
    this.buttons = [];
    this.feedPrio = 0;
    this.feedUntil = 0;
    this.gs = this.scene.get('game') as GameScene;

    // --- barra in alto
    this.add.rectangle(0, 0, W, TOP, 0x120e18).setOrigin(0);
    this.add.rectangle(0, TOP - 2, W, 2, 0x3a2e4d).setOrigin(0);
    this.nameT = this.txt(14, 8, '', 14, '#7ff6ff', true);
    this.bar = this.add.graphics();
    this.countT = this.txt(W - 14, 8, '', 16, '#ffffff', true).setOrigin(1, 0);
    this.timeT = this.txt(W - 14, 34, '', 14, '#aaaaaa').setOrigin(1, 0);
    const help = this.add.circle(W - 212, 32, 19, 0x3a2e4d).setStrokeStyle(2, 0xffd166).setInteractive({ useHandCursor: true });
    this.txt(W - 212, 32, '?', 20, '#ffd166', true).setOrigin(0.5);
    help.on('pointerdown', () => this.showTutorial());
    const snd = this.add.rectangle(W - 150, 32, 70, 34, 0x3a2e4d).setStrokeStyle(2, 0x56cfe1).setInteractive({ useHandCursor: true });
    this.soundT = this.txt(W - 150, 32, '', 12, '#ffffff', true).setOrigin(0.5);
    const sndLabel = () => this.soundT.setText(['AUDIO', 'MUSICA', 'MUTO'][audio.mode]);
    sndLabel();
    snd.on('pointerdown', () => {
      audio.unlock();
      const m = audio.cycleMode();
      sndLabel();
      audio.click();
      this.gs.feed('Audio', ['Audio completo: musica, effetti e voce.', 'Musica ed effetti, senza voce.', 'Audio spento.'][m], 0x56cfe1, 1, 2000);
    });
    // qualsiasi tocco sblocca l'audio (richiesto dai browser)
    this.input.on('pointerdown', () => audio.unlock());

    // --- pannello in basso
    this.add.rectangle(0, PANEL_Y, W, H - PANEL_Y, 0x1a1325).setOrigin(0);
    this.add.rectangle(0, PANEL_Y, W, 2, 0x3a2e4d).setOrigin(0);
    this.feedWho = this.txt(16, PANEL_Y + 10, '', 15, '#ffd166', true);
    this.feedText = this.txt(16, PANEL_Y + 32, '', 18, '#ffffff').setWordWrapWidth(W - 32).setLineSpacing(3).setMaxLines(4);
    this.ticker = this.txt(16, PANEL_Y + 136, '', 14, '#bbbbbb').setWordWrapWidth(W - 32);
    this.target = this.txt(16, PANEL_Y + 158, '', 15, '#ffffff').setWordWrapWidth(W - 32);

    const ids: ActionId[] = ['s0', 's1', 's2', 'faccia', 'imitazione', 'extra'];
    const bw = (W - 32 - 16) / 3;
    ids.forEach((id, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const x = 16 + bw / 2 + col * (bw + 8);
      const y = H - 16 - BTN_H / 2 - (1 - row) * (BTN_H + 8);
      const bg = this.add.rectangle(0, 0, bw, BTN_H, 0x2b2238).setStrokeStyle(2, 0xffffff);
      bg.setInteractive({ useHandCursor: true });
      const label = this.txt(0, -9, '', 17, '#ffffff', true).setOrigin(0.5).setAlign('center');
      const sub = this.txt(0, 17, '', 12, '#dddddd').setOrigin(0.5);
      const cont = this.add.container(x, y, [bg, label, sub]);
      bg.on('pointerdown', () => {
        this.tweens.add({ targets: cont, scale: 0.93, yoyo: true, duration: 70 });
        this.gs.playerAct(id);
      });
      this.buttons.push({ id, cont, bg, label, sub });
    });

    this.banner = this.add
      .text(W / 2, TOP + 70, '', {
        fontFamily: FONT_BOLD,
        fontSize: '28px',
        color: '#ffd166',
        stroke: '#000000',
        strokeThickness: 7,
        align: 'center',
        wordWrap: { width: W - 40 },
      })
      .setOrigin(0.5)
      .setDepth(26000)
      .setAlpha(0)
      .setResolution(2);

    this.resist = new Resist(this);
    this.delivery = new Delivery(this);
    // bordo rosso quando ti provocano o stai per ridere
    this.vignette = this.add.graphics().setDepth(25000).setAlpha(0);
    for (let i = 0; i < 14; i++) {
      this.vignette.lineStyle(4, 0xef476f, 0.5 * (1 - i / 14));
      this.vignette.strokeRect(2 + i * 4, TOP + 2 + i * 4, W - 4 - i * 8, PANEL_Y - TOP - 4 - i * 8);
    }
    this.ready = true;

    let seen = false;
    try {
      seen = localStorage.getItem('fs-tut') === '1';
    } catch {
      /* niente */
    }
    if (!seen) this.showTutorial();
  }

  private txt(x: number, y: number, s: string, size: number, color: string, bold = false) {
    return this.add
      .text(x, y, s, { fontFamily: bold ? FONT_BOLD : FONT, fontSize: `${size}px`, color })
      .setResolution(2);
  }

  showTutorial() {
    if (this.tut) return;
    this.gs.scene.pause();
    const bg = this.add.rectangle(0, 0, W, H, 0x0c0912, 0.96).setOrigin(0).setInteractive();
    const title = this.txt(W / 2, 70, 'Come si gioca', 34, '#ffd166', true).setOrigin(0.5);
    const steps = [
      ['1', 'Tocca il pavimento per muoverti tra Salotto, Cucina e Sala giochi. Tocca divani, sedie e pouf per sederti; armadio, frigo, pianoforte e jukebox per usarli.'],
      ['2', 'Premi un pulsante in basso per attaccare il concorrente più vicino (o quello che hai toccato).'],
      ['3', 'Tempo comico: dici la preparazione, poi tocca quando i due cerchi combaciano. Insisti sullo stesso bersaglio per la combo.'],
      ['4', 'Chi ti punta ha un punto esclamativo rosso: puoi scappare. Se ti prende, ascolta la battuta e supera la prova per non ridere.'],
      ['5', 'Chi ride viene beccato dai conduttori: alla prima ammonizione, alla seconda è fuori. Da eliminato puoi rientrare come ospite.'],
    ];
    const parts: Phaser.GameObjects.GameObject[] = [bg, title];
    let y = 124;
    for (const [icon, text] of steps) {
      parts.push(this.add.circle(46, y + 14, 17, 0xffd166));
      parts.push(this.txt(46, y + 14, icon, 20, '#120e18', true).setOrigin(0.5));
      const t = this.txt(88, y + 2, text, 19, '#ffffff').setWordWrapWidth(W - 110).setLineSpacing(3);
      parts.push(t);
      y += Math.max(56, t.height + 22);
    }
    const btn = this.add.rectangle(W / 2, H - 110, W - 80, 84, 0xef476f).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
    const bt = this.txt(W / 2, H - 110, 'Ho capito, si gioca!', 26, '#ffffff', true).setOrigin(0.5);
    parts.push(btn, bt);
    this.tut = this.add.container(0, 0, parts).setDepth(40000);
    btn.on('pointerdown', () => {
      try {
        localStorage.setItem('fs-tut', '1');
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

  update(time: number, delta: number) {
    const gs = this.gs;
    if (!gs || !gs.player || !this.ready) return;
    const dt = Math.min(0.1, delta / 1000);
    this.resist.update(dt);
    this.delivery.update(dt);
    // vignetta: forte quando ti provocano, pulsante quando stai per ridere
    const pm = gs.player.isGuest ? 0 : gs.player.meter;
    const want = this.resist.active ? 0.85 + 0.15 * Math.sin(time / 120) : pm > 70 ? 0.25 + 0.25 * Math.abs(Math.sin(time / 300)) : 0;
    this.vignette.setAlpha(Phaser.Math.Linear(this.vignette.alpha, want, 0.15));

    for (const e of gs.uiEvents.splice(0)) {
      if (e.type === 'ticker') this.ticker.setText(e.text);
      else if (e.type === 'banner') this.showBanner(e.text, e.color);
      else if (e.type === 'out') this.showOut(e.canReenter);
      else if (e.prio >= this.feedPrio || time > this.feedUntil) {
        this.feedPrio = e.prio;
        this.feedUntil = time + e.ms;
        this.feedWho.setText(e.who).setColor(Phaser.Display.Color.IntegerToColor(e.color).rgba);
        this.feedText.setText(e.text).setAlpha(1);
      }
    }
    if (time > this.feedUntil) {
      this.feedPrio = 0;
      this.feedText.setAlpha(0.55);
    }

    // --- barra in alto
    const me = gs.player;
    const g = this.bar;
    g.clear();
    if (me.isGuest) {
      this.nameT.setText(`OSPITE · ${areaOf(me.tx).name}`).setColor('#ffd166');
      const left = Math.max(0, gs.guestLeft);
      g.fillStyle(0x2a2233);
      g.fillRoundedRect(14, 32, 230, 20, 6);
      g.fillStyle(0xffd166);
      g.fillRoundedRect(14, 32, Math.max(8, (230 * left) / 60), 20, 6);
      this.countT.setText(`${gs.alive(true).length} in gara`);
      this.timeT.setText(`ancora ${Math.ceil(left)}s`);
      this.updateButtons(gs, me);
      this.updateTarget(gs, me);
      return;
    }
    this.nameT.setText(`${me.def.name} · ${areaOf(me.tx).name}`).setColor('#7ff6ff');
    const v = Phaser.Math.Clamp(me.meter / 100, 0, 1);
    g.fillStyle(0x2a2233);
    g.fillRoundedRect(14, 32, 230, 20, 6);
    g.fillStyle(v < 0.5 ? 0x80ed99 : v < 0.8 ? 0xffd166 : 0xef476f);
    g.fillRoundedRect(14, 32, Math.max(8, 230 * v), 20, 6);
    for (let i = 0; i < 2; i++) {
      g.fillStyle(i < me.warnings ? 0xffd60a : 0x3a3344);
      g.fillRoundedRect(254 + i * 22, 30, 15, 24, 3);
    }
    this.countT.setText(`${gs.alive(true).length} in gara`);
    const m = Math.floor(gs.elapsed / 60);
    const s = Math.floor(gs.elapsed % 60);
    this.timeT.setText(`${m}:${s.toString().padStart(2, '0')}`);

    this.updateTarget(gs, me);
    this.updateButtons(gs, me);
  }

  private updateTarget(gs: GameScene, me: GameScene['player']) {
    // --- bersaglio
    const t = gs.currentTarget();
    if (!me.alive) this.target.setText('Sei fuori...');
    else if (!t) this.target.setText('');
    else {
      const weak = t.weakKnown && t.def.weakTo ? STYLE_LABEL[t.def.weakTo] : '???';
      const imm = t.strongKnown && t.def.strongVs ? STYLE_LABEL[t.def.strongVs] : '???';
      const tell = t.meter > 72 ? ' · sta per cedere!' : t.meter > 45 ? ' · trattiene' : '';
      this.target.setText(`Bersaglio: ${t.short} (${SPECIES_LABEL[t.def.look.species]}) · risata ${Math.round(t.meter)}%${tell}\nDebole a: ${weak} · Immune a: ${imm}`);
    }

  }

  private updateButtons(gs: GameScene, me: GameScene['player']) {
    // --- pulsanti
    const ready = gs.playerReady();
    const extra = me.holding
      ? { label: 'Oggetto', sub: me.holding.name, color: 0xffd166, on: true }
      : gs.gen.hasTormentone(me.def.id)
        ? { label: 'Tormentone', sub: 'riprendila!', color: 0xff70a6, on: true }
        : { label: 'Oggetto', sub: 'raccogline uno', color: 0x666666, on: false };
    for (const b of this.buttons) {
      let label = '';
      let sub = '';
      let color = 0xffffff;
      let on = ready;
      if (b.id === 's0' || b.id === 's1' || b.id === 's2') {
        const st = gs.offered[Number(b.id[1])];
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
      } else {
        label = extra.label;
        sub = extra.sub;
        color = extra.color;
        on = ready && extra.on;
      }
      b.label.setText(label);
      b.sub.setText(sub);
      b.bg.setFillStyle(on ? Phaser.Display.Color.ValueToColor(color).darken(48).color : 0x221b2c);
      b.bg.setStrokeStyle(2, color, on ? 1 : 0.3);
      b.cont.setAlpha(on ? 1 : 0.45);
    }
  }

  /** Sei stato eliminato: chiedi di rientrare o guarda la classifica. */
  private showOut(canReenter: boolean) {
    this.outPanel?.destroy();
    const ph = H - PANEL_Y;
    const bg = this.add.rectangle(0, 0, W, ph, 0x1a1325, 1).setOrigin(0).setStrokeStyle(3, 0xffd166).setInteractive();
    const t1 = this.txt(W / 2, 30, 'Sei stato eliminato!', 26, '#ef476f', true).setOrigin(0.5);
    const t2 = this.txt(W / 2, 70, canReenter ? 'Puoi chiedere alla regia di rientrare come ospite\nper 60 secondi: non puoi ridere, solo far ridere.' : 'Grazie per aver giocato!', 16, '#dddddd')
      .setOrigin(0.5)
      .setAlign('center');
    const parts: Phaser.GameObjects.GameObject[] = [bg, t1, t2];
    const mk = (y: number, label: string, color: number, fn: () => void) => {
      const b = this.add.rectangle(W / 2, y, W - 60, 78, color).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
      const l = this.txt(W / 2, y, label, 22, '#ffffff', true).setOrigin(0.5);
      b.on('pointerdown', () => {
        audio.click();
        fn();
      });
      parts.push(b, l);
    };
    if (canReenter)
      mk(170, 'Chiedi di rientrare', 0xef476f, () => {
        this.outPanel?.destroy();
        this.outPanel = undefined;
        this.gs.requestReentry();
      });
    mk(canReenter ? 268 : 190, 'Vedi la classifica', 0x3a2e4d, () => {
      this.outPanel?.destroy();
      this.outPanel = undefined;
      this.gs.endGame();
    });
    this.outPanel = this.add.container(0, PANEL_Y, parts).setDepth(31000);
  }
}

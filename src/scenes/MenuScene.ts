import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { makeCharTexture } from '../render/charTexture';
import { makeIcons } from '../render/icons';
import { ACCESSORY_LABEL, DEFAULT_PLAYER_LOOK, type Look, SPECIES_LABEL, SPECIES_LIST, speciesPalette } from '../data/characters';
import { DIFFICULTIES } from '../difficulty';
import { FONT, FONT_BOLD, H, hiDpi, W } from '../layout';

export class MenuScene extends Phaser.Scene {
  private look: Look = { ...DEFAULT_PLAYER_LOOK };
  private colorIdx = 0;
  private preview!: Phaser.GameObjects.Image;
  private texN = 0;
  private rows: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('menu');
  }

  /** Scegli il tuo personaggio: animale, colore, accessorio. */
  private buildPicker() {
    // ultimo personaggio usato
    const savedLook = this.registry.get('playerLook') as Look | undefined;
    if (savedLook) this.look = { ...savedLook, costume: undefined };
    else {
      try {
        const j = JSON.parse(lsGet('fs-look') ?? 'null');
        if (j && SPECIES_LIST.includes(j.s)) {
          const pal = speciesPalette(j.s);
          this.colorIdx = Math.min(pal.length - 1, Math.max(0, j.c | 0));
          this.look = { species: j.s, color: pal[this.colorIdx][0], color2: pal[this.colorIdx][1], accessory: (j.a | 0) % 6, height: 1 };
        }
      } catch {
        /* niente */
      }
    }
    const pal = speciesPalette(this.look.species);
    const ci = pal.findIndex(([a, b]) => a === this.look.color && b === this.look.color2);
    this.colorIdx = ci >= 0 ? ci : 0;

    const cardY = 140;
    this.add.rectangle(30, cardY, W - 60, 340, 0x1b1426, 0.92).setOrigin(0).setStrokeStyle(2, 0x3a2e4d);
    this.add.text(52, cardY + 16, 'IL TUO PERSONAGGIO', { fontFamily: FONT_BOLD, fontSize: '14px', color: '#ffd166' }).setResolution(2);
    const rnd = this.add.rectangle(W - 100, cardY + 26, 104, 34, 0x2b2238).setStrokeStyle(2, 0x56cfe1).setInteractive({ useHandCursor: true });
    this.add.text(W - 100, cardY + 26, 'A caso', { fontFamily: FONT_BOLD, fontSize: '14px', color: '#ffffff' }).setOrigin(0.5).setResolution(2);
    rnd.on('pointerdown', () => {
      audio.unlock();
      audio.click();
      this.look.species = Phaser.Utils.Array.GetRandom(SPECIES_LIST);
      this.colorIdx = Phaser.Math.Between(0, speciesPalette(this.look.species).length - 1);
      this.look.accessory = Phaser.Math.Between(0, 5);
      this.applyColor();
      this.redraw();
    });

    this.add.ellipse(W / 2, cardY + 186, 90, 22, 0x000000, 0.4);
    this.preview = this.add.image(W / 2, cardY + 190, '__DEFAULT').setOrigin(0.5, 1).setScale(0.75);
    this.tweens.add({ targets: this.preview, scaleY: 0.77, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.InOut' });

    const row = (y: number, onPrev: () => void, onNext: () => void) => {
      const mk = (x: number, label: string, fn: () => void) => {
        const b = this.add.rectangle(x, y, 60, 40, 0x2b2238).setStrokeStyle(2, 0xffd166, 0.7).setInteractive({ useHandCursor: true });
        this.add.text(x, y, label, { fontFamily: FONT_BOLD, fontSize: '20px', color: '#ffd166' }).setOrigin(0.5).setResolution(2);
        b.on('pointerdown', () => {
          audio.unlock();
          audio.click();
          fn();
          this.redraw();
        });
      };
      mk(86, '<', onPrev);
      mk(W - 86, '>', onNext);
      const t = this.add.text(W / 2, y, '', { fontFamily: FONT_BOLD, fontSize: '17px', color: '#ffffff' }).setOrigin(0.5).setResolution(2);
      this.rows.push(t);
    };
    const step = (d: number) => {
      const i = SPECIES_LIST.indexOf(this.look.species);
      this.look.species = SPECIES_LIST[(i + d + SPECIES_LIST.length) % SPECIES_LIST.length];
      this.colorIdx = 0;
      this.applyColor();
    };
    const colorStep = (d: number) => {
      const n = speciesPalette(this.look.species).length;
      this.colorIdx = (this.colorIdx + d + n) % n;
      this.applyColor();
    };
    const accStep = (d: number) => {
      this.look.accessory = (this.look.accessory + d + 6) % 6;
    };
    this.rows = [];
    row(cardY + 222, () => step(-1), () => step(1));
    row(cardY + 268, () => colorStep(-1), () => colorStep(1));
    row(cardY + 314, () => accStep(-1), () => accStep(1));
    this.redraw();
  }

  private applyColor() {
    const pal = speciesPalette(this.look.species);
    const [c1, c2] = pal[this.colorIdx % pal.length];
    this.look.color = c1;
    this.look.color2 = c2;
  }

  private redraw() {
    const key = `menu-me-${++this.texN}`;
    const old = this.preview.texture.key;
    makeCharTexture(this, key, this.look, 'smile');
    this.preview.setTexture(key);
    if (old.startsWith('menu-me-') && this.textures.exists(old)) this.textures.remove(old);
    const sp = SPECIES_LABEL[this.look.species];
    const n = speciesPalette(this.look.species).length;
    this.rows[0]?.setText(sp.charAt(0).toUpperCase() + sp.slice(1));
    this.rows[1]?.setText(`Colore ${(this.colorIdx % n) + 1} di ${n}`);
    this.rows[2]?.setText(`Accessorio: ${ACCESSORY_LABEL[this.look.accessory]}`);
  }

  create() {
    hiDpi(this);
    const g = this.add.graphics();
    g.fillGradientStyle(0x2a1d3a, 0x2a1d3a, 0x120e18, 0x120e18, 1);
    g.fillRect(0, 0, W, H);

    for (let i = 0; i < 30; i++) {
      const c = this.add.rectangle(
        Phaser.Math.Between(0, W),
        Phaser.Math.Between(-H, 0),
        7,
        12,
        Phaser.Utils.Array.GetRandom([0xff70a6, 0xffd166, 0x56cfe1, 0x80ed99, 0xb388eb]),
      );
      this.tweens.add({
        targets: c,
        y: H + 40,
        angle: 360,
        duration: Phaser.Math.Between(6000, 10000),
        repeat: -1,
        delay: Phaser.Math.Between(0, 5000),
      });
    }

    makeIcons(this);
    this.add
      .text(W / 2, 64, "DON'T CRACK UP!", {
        fontFamily: FONT_BOLD,
        fontSize: '42px',
        color: '#ffd166',
        stroke: '#000000',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setShadow(0, 0, '#ff70a6', 18, true, true)
      .setResolution(2);
    this.add
      .text(W / 2, 112, 'Una stanza. Tanti comici. Vietato ridere.', { fontFamily: FONT, fontSize: '18px', color: '#ffffff' })
      .setOrigin(0.5)
      .setResolution(2);

    this.buildPicker();

    const saved = (this.registry.get('playerName') as string) || lsGet('fs-name') || '';
    this.add.text(W / 2, 506, 'Come ti chiami?', { fontFamily: FONT, fontSize: '18px', color: '#bbbbbb' }).setOrigin(0.5).setResolution(2);
    const input = this.add.dom(W / 2, 546).createFromHTML(
      `<input id="fs-name" maxlength="14" placeholder="Il tuo nome" value="${escapeHtml(saved)}" style="width:300px;height:54px;font-size:24px;border-radius:12px;border:2px solid #ffd166;background:#1b1426;color:#fff;text-align:center;outline:none;box-sizing:border-box" />`,
    );

    // difficoltà
    this.add.text(W / 2, 598, 'Difficoltà', { fontFamily: FONT, fontSize: '16px', color: '#bbbbbb' }).setOrigin(0.5).setResolution(2);
    let diff = (this.registry.get('difficulty') as number) ?? Number(lsGet('fs-diff') ?? 1);
    if (!(diff >= 0 && diff <= 2)) diff = 1;
    const dBtns: Phaser.GameObjects.Rectangle[] = [];
    const paint = () => dBtns.forEach((b, i) => b.setFillStyle(i === diff ? 0xffd166 : 0x2b2238).setStrokeStyle(2, 0xffd166, i === diff ? 1 : 0.4));
    const dLabels: Phaser.GameObjects.Text[] = [];
    DIFFICULTIES.forEach((d, i) => {
      const x = W / 2 + (i - 1) * 160;
      const b = this.add.rectangle(x, 636, 148, 46, 0x2b2238).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, 636, d.name, { fontFamily: FONT_BOLD, fontSize: '18px', color: '#ffffff' }).setOrigin(0.5).setResolution(2);
      b.on('pointerdown', () => {
        diff = i;
        audio.unlock();
        audio.click();
        paint();
        dLabels.forEach((l, j) => l.setColor(j === diff ? '#120e18' : '#ffffff'));
      });
      dBtns.push(b);
      dLabels.push(t);
    });
    paint();
    dLabels.forEach((l, j) => l.setColor(j === diff ? '#120e18' : '#ffffff'));

    const btn = this.add.rectangle(W / 2, 726, W - 80, 88, 0xef476f).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
    this.add.text(W / 2, 726, 'ENTRA NELLA STANZA', { fontFamily: FONT_BOLD, fontSize: '28px', color: '#ffffff' }).setOrigin(0.5).setResolution(2);
    this.tweens.add({ targets: btn, scale: 1.03, yoyo: true, repeat: -1, duration: 650 });

    const start = () => {
      audio.unlock();
      audio.click();
      const el = input.getChildByID('fs-name') as HTMLInputElement | null;
      el?.blur();
      const name = (el?.value || '').trim() || 'Novellino';
      this.registry.set('playerName', name);
      this.registry.set('difficulty', diff);
      this.registry.set('playerLook', this.look);
      lsSet('fs-look', JSON.stringify({ s: this.look.species, c: this.colorIdx, a: this.look.accessory }));
      lsSet('fs-diff', String(diff));
      lsSet('fs-name', name);
      this.scene.start('game');
    };
    btn.on('pointerdown', start);
    this.input.keyboard?.on('keydown-ENTER', start);

    this.add
      .text(W / 2, 820, 'Fai ridere gli altri. Tu resta serio.\nChi ride due volte è fuori.', {
        fontFamily: FONT,
        fontSize: '18px',
        color: '#cccccc',
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5)
      .setResolution(2);
    this.add.text(W / 2, H - 30, 'prototipo · mayday-gaming', { fontFamily: FONT, fontSize: '13px', color: '#777777' }).setOrigin(0.5).setResolution(2);
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
function lsGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function lsSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* niente */
  }
}

import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { makeIcons } from '../render/icons';
import { DIFFICULTIES } from '../difficulty';
import { FONT, FONT_BOLD, H, hiDpi, W } from '../layout';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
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
    this.add.image(W / 2, 170, 'ic-serious').setScale(0.5);
    this.add
      .text(W / 2, 290, 'FACCIA\nSERIA', {
        fontFamily: FONT_BOLD,
        fontSize: '72px',
        color: '#ffd166',
        stroke: '#000000',
        strokeThickness: 10,
        align: 'center',
        lineSpacing: -10,
      })
      .setOrigin(0.5)
      .setShadow(0, 0, '#ff70a6', 20, true, true)
      .setResolution(2);
    this.add
      .text(W / 2, 400, 'Una stanza. Tanti comici.\nVietato ridere.', {
        fontFamily: FONT,
        fontSize: '22px',
        color: '#ffffff',
        align: 'center',
      })
      .setOrigin(0.5)
      .setResolution(2);

    const saved = (this.registry.get('playerName') as string) || lsGet('fs-name') || '';
    this.add.text(W / 2, 498, 'Come ti chiami?', { fontFamily: FONT, fontSize: '18px', color: '#bbbbbb' }).setOrigin(0.5).setResolution(2);
    const input = this.add.dom(W / 2, 552).createFromHTML(
      `<input id="fs-name" maxlength="14" placeholder="Il tuo nome" value="${escapeHtml(saved)}" style="width:300px;height:54px;font-size:24px;border-radius:12px;border:2px solid #ffd166;background:#1b1426;color:#fff;text-align:center;outline:none;box-sizing:border-box" />`,
    );

    // difficoltà
    this.add.text(W / 2, 612, 'Difficoltà', { fontFamily: FONT, fontSize: '16px', color: '#bbbbbb' }).setOrigin(0.5).setResolution(2);
    let diff = (this.registry.get('difficulty') as number) ?? Number(lsGet('fs-diff') ?? 1);
    if (!(diff >= 0 && diff <= 2)) diff = 1;
    const dBtns: Phaser.GameObjects.Rectangle[] = [];
    const paint = () => dBtns.forEach((b, i) => b.setFillStyle(i === diff ? 0xffd166 : 0x2b2238).setStrokeStyle(2, 0xffd166, i === diff ? 1 : 0.4));
    const dLabels: Phaser.GameObjects.Text[] = [];
    DIFFICULTIES.forEach((d, i) => {
      const x = W / 2 + (i - 1) * 160;
      const b = this.add.rectangle(x, 652, 148, 46, 0x2b2238).setInteractive({ useHandCursor: true });
      const t = this.add.text(x, 652, d.name, { fontFamily: FONT_BOLD, fontSize: '18px', color: '#ffffff' }).setOrigin(0.5).setResolution(2);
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

    const btn = this.add.rectangle(W / 2, 750, W - 80, 96, 0xef476f).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
    this.add.text(W / 2, 750, 'ENTRA NELLA STANZA', { fontFamily: FONT_BOLD, fontSize: '28px', color: '#ffffff' }).setOrigin(0.5).setResolution(2);
    this.tweens.add({ targets: btn, scale: 1.03, yoyo: true, repeat: -1, duration: 650 });

    const start = () => {
      audio.unlock();
      audio.click();
      const el = input.getChildByID('fs-name') as HTMLInputElement | null;
      el?.blur();
      const name = (el?.value || '').trim() || 'Novellino';
      this.registry.set('playerName', name);
      this.registry.set('difficulty', diff);
      lsSet('fs-diff', String(diff));
      lsSet('fs-name', name);
      this.scene.start('game');
    };
    btn.on('pointerdown', start);
    this.input.keyboard?.on('keydown-ENTER', start);

    this.add
      .text(W / 2, 850, 'Fai ridere gli altri. Tu resta serio.\nChi ride due volte è fuori.', {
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

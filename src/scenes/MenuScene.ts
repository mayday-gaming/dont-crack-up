import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { makeIcons } from '../render/icons';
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

    const btn = this.add.rectangle(W / 2, 680, W - 80, 96, 0xef476f).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
    this.add.text(W / 2, 680, 'ENTRA NELLA STANZA', { fontFamily: FONT_BOLD, fontSize: '28px', color: '#ffffff' }).setOrigin(0.5).setResolution(2);
    this.tweens.add({ targets: btn, scale: 1.03, yoyo: true, repeat: -1, duration: 650 });

    const start = () => {
      audio.unlock();
      audio.click();
      const el = input.getChildByID('fs-name') as HTMLInputElement | null;
      el?.blur();
      const name = (el?.value || '').trim() || 'Novellino';
      this.registry.set('playerName', name);
      lsSet('fs-name', name);
      this.scene.start('game');
    };
    btn.on('pointerdown', start);
    this.input.keyboard?.on('keydown-ENTER', start);

    this.add
      .text(W / 2, 790, 'Fai ridere gli altri. Tu resta serio.\nChi ride due volte è fuori.', {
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

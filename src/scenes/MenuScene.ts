import Phaser from 'phaser';

const FONT = 'Arial, sans-serif';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('menu');
  }

  create() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x2a1d3a, 0x2a1d3a, 0x120e18, 0x120e18, 1);
    g.fillRect(0, 0, 960, 640);

    // coriandoli
    for (let i = 0; i < 40; i++) {
      const c = this.add.rectangle(
        Phaser.Math.Between(0, 960),
        Phaser.Math.Between(-640, 0),
        6,
        10,
        Phaser.Utils.Array.GetRandom([0xff70a6, 0xffd166, 0x56cfe1, 0x80ed99, 0xb388eb]),
      );
      this.tweens.add({
        targets: c,
        y: 680,
        angle: 360,
        duration: Phaser.Math.Between(5000, 9000),
        repeat: -1,
        delay: Phaser.Math.Between(0, 4000),
      });
    }

    this.add
      .text(480, 120, 'FACCIA SERIA', {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '64px',
        color: '#ffd166',
        stroke: '#000000',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setShadow(0, 0, '#ff70a6', 18, true, true)
      .setResolution(2);
    this.add
      .text(480, 180, 'Una stanza. Tanti comici. Vietato ridere.', { fontFamily: FONT, fontSize: '20px', color: '#ffffff' })
      .setOrigin(0.5)
      .setResolution(2);

    const rules = [
      '👣  Tocca il pavimento per muoverti',
      '🎯  Tocca un concorrente vicino e scegli come farlo ridere',
      '🛡️  Quando provano con te, premi TRATTIENI nella zona verde',
      '🟨  Una risata = ammonizione. Due = fuori',
      '🔎  Scopri il punto debole di ognuno · raccogli gli oggetti di scena',
      '🔁  Una gag che ha fatto ridere può tornare come tormentone',
    ];
    this.add
      .text(480, 300, rules.join('\n'), { fontFamily: FONT, fontSize: '15px', color: '#dddddd', lineSpacing: 8, align: 'left' })
      .setOrigin(0.5)
      .setResolution(2);

    const saved = (this.registry.get('playerName') as string) || localStorageGet('fs-name') || '';
    const input = this.add.dom(480, 440).createFromHTML(
      `<input id="fs-name" maxlength="14" placeholder="Il tuo nome" value="${escapeHtml(saved)}" style="width:240px;padding:10px 12px;font-size:18px;border-radius:10px;border:2px solid #ffd166;background:#1b1426;color:#fff;text-align:center;outline:none" />`,
    );

    const btn = this.add.rectangle(480, 515, 300, 60, 0xef476f).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
    this.add
      .text(480, 515, 'ENTRA NELLA STANZA', { fontFamily: 'Arial Black, Arial', fontSize: '20px', color: '#ffffff' })
      .setOrigin(0.5)
      .setResolution(2);
    this.tweens.add({ targets: btn, scale: 1.04, yoyo: true, repeat: -1, duration: 600 });

    const start = () => {
      const el = input.getChildByID('fs-name') as HTMLInputElement | null;
      const name = (el?.value || '').trim() || 'Novellino';
      this.registry.set('playerName', name);
      localStorageSet('fs-name', name);
      this.scene.start('game');
    };
    btn.on('pointerdown', start);
    this.input.keyboard?.on('keydown-ENTER', start);

    this.add
      .text(480, 610, 'prototipo · mayday-gaming', { fontFamily: FONT, fontSize: '11px', color: '#777777' })
      .setOrigin(0.5)
      .setResolution(2);
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function localStorageGet(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}

function localStorageSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* niente */
  }
}

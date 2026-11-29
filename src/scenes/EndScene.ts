import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { FONT, FONT_BOLD, H, hiDpi, W } from '../layout';
import type { RankRow } from './GameScene';

interface EndData {
  rows: RankRow[];
  playerWon: boolean;
  pos: number;
  time: number;
  survivors: number;
  guest?: boolean;
}

export class EndScene extends Phaser.Scene {
  constructor() {
    super('end');
  }

  create(data: EndData) {
    hiDpi(this);
    const g = this.add.graphics();
    g.fillGradientStyle(0x2a1d3a, 0x2a1d3a, 0x120e18, 0x120e18, 1);
    g.fillRect(0, 0, W, H);

    const m = Math.floor(data.time / 60);
    const s = Math.floor(data.time % 60)
      .toString()
      .padStart(2, '0');
    const title = data.playerWon ? 'HAI VINTO!' : 'SEI FUORI!';
    const sub = data.playerWon
      ? `Sei rimasto serio fino alla fine (${m}:${s}).`
      : data.survivors > 1
        ? `Hai resistito ${m}:${s}.\nIn stanza restano in ${data.survivors}.`
        : `Sei arrivato ${data.pos}° su ${data.rows.length}.`;
    const me = data.rows.find((r) => r.isPlayer);
    const extra = data.guest && me ? `\nDa ospite e in gara hai fatto ridere ${me.laughs} volte.` : '';

    this.add
      .text(W / 2, 120, title, {
        fontFamily: FONT_BOLD,
        fontSize: '52px',
        color: data.playerWon ? '#ffd166' : '#ef476f',
        stroke: '#000000',
        strokeThickness: 8,
        align: 'center',
      })
      .setOrigin(0.5)
      .setResolution(2);
    this.add
      .text(W / 2, 236, sub + extra, { fontFamily: FONT, fontSize: '20px', color: '#ffffff', align: 'center' })
      .setOrigin(0.5)
      .setResolution(2);

    const showPos = data.survivors <= 1;
    let y = data.guest ? 304 : 290;
    data.rows.slice(0, 12).forEach((r, i) => {
      const p = showPos || i >= data.survivors ? `${i + 1}.` : '—';
      const who = r.isPlayer ? `${r.name} (tu)` : r.name;
      const col = r.isPlayer ? '#7ff6ff' : '#dddddd';
      this.add.text(40, y, p, { fontFamily: FONT, fontSize: '18px', color: col }).setResolution(2);
      this.add.text(84, y, who, { fontFamily: FONT, fontSize: '18px', color: col, fontStyle: r.isPlayer ? 'bold' : '' }).setResolution(2);
      this.add
        .text(W - 40, y, `${r.laughs} risate`, { fontFamily: FONT, fontSize: '18px', color: col })
        .setOrigin(1, 0)
        .setResolution(2);
      y += 36;
    });
    this.add
      .text(W - 40, y + 4, 'risate = quante volte hai fatto ridere qualcuno', { fontFamily: FONT, fontSize: '13px', color: '#888888' })
      .setOrigin(1, 0)
      .setResolution(2);

    const again = this.add.rectangle(W / 2, H - 150, W - 80, 88, 0xef476f).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
    this.add.text(W / 2, H - 150, 'RIGIOCA', { fontFamily: FONT_BOLD, fontSize: '30px', color: '#fff' }).setOrigin(0.5).setResolution(2);
    again.on('pointerdown', () => {
      audio.click();
      this.scene.start('game');
    });

    const menu = this.add.rectangle(W / 2, H - 52, W - 80, 64, 0x3a2e4d).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
    this.add.text(W / 2, H - 52, 'MENU', { fontFamily: FONT_BOLD, fontSize: '22px', color: '#fff' }).setOrigin(0.5).setResolution(2);
    menu.on('pointerdown', () => this.scene.start('menu'));
  }
}

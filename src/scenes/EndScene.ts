import Phaser from 'phaser';
import type { RankRow } from './GameScene';

const FONT = 'Arial, sans-serif';

interface EndData {
  rows: RankRow[];
  playerWon: boolean;
  pos: number;
  time: number;
  survivors: number;
}

export class EndScene extends Phaser.Scene {
  constructor() {
    super('end');
  }

  create(data: EndData) {
    const g = this.add.graphics();
    g.fillGradientStyle(0x2a1d3a, 0x2a1d3a, 0x120e18, 0x120e18, 1);
    g.fillRect(0, 0, 960, 640);

    const m = Math.floor(data.time / 60);
    const s = Math.floor(data.time % 60)
      .toString()
      .padStart(2, '0');
    const title = data.playerWon ? '🏆 HAI VINTO! 🏆' : '😂 SEI FUORI!';
    const sub = data.playerWon
      ? `Sei rimasto serio fino alla fine (${m}:${s}).`
      : data.survivors > 1
        ? `Sei uscito dopo ${m}:${s}. In stanza restano in ${data.survivors}.`
        : `Sei arrivato ${data.pos}° su ${data.rows.length}.`;

    this.add
      .text(480, 70, title, {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '44px',
        color: data.playerWon ? '#ffd166' : '#ef476f',
        stroke: '#000000',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setResolution(2);
    this.add.text(480, 120, sub, { fontFamily: FONT, fontSize: '18px', color: '#ffffff' }).setOrigin(0.5).setResolution(2);

    const showPos = data.survivors <= 1;
    const lines = data.rows.slice(0, 12).map((r, i) => {
      const p = showPos ? `${i + 1}.` : i < data.survivors ? '—' : `${i + 1}.`;
      const who = r.isPlayer ? `${r.name} (tu)` : `${r.name} ${r.nick}`;
      return `${p.padEnd(4)} ${who}   ·   risate provocate: ${r.laughs}`;
    });
    this.add
      .text(480, 150, lines.join('\n'), { fontFamily: FONT, fontSize: '15px', color: '#dddddd', lineSpacing: 7, align: 'left' })
      .setOrigin(0.5, 0)
      .setResolution(2);

    const again = this.add.rectangle(380, 580, 200, 54, 0xef476f).setStrokeStyle(3, 0xffffff).setInteractive({ useHandCursor: true });
    this.add.text(380, 580, 'RIGIOCA', { fontFamily: 'Arial Black, Arial', fontSize: '20px', color: '#fff' }).setOrigin(0.5).setResolution(2);
    again.on('pointerdown', () => this.scene.start('game'));

    const menu = this.add.rectangle(590, 580, 160, 54, 0x3a2e4d).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
    this.add.text(590, 580, 'MENU', { fontFamily: 'Arial Black, Arial', fontSize: '18px', color: '#fff' }).setOrigin(0.5).setResolution(2);
    menu.on('pointerdown', () => this.scene.start('menu'));
  }
}

import Phaser from 'phaser';
import { audio } from '../audio/audio';
import { FONT, FONT_BOLD, H, hiDpi, W } from '../layout';
import { makeCharTexture } from '../render/charTexture';
import type { EndData, RankRow } from './GameScene';

const CONFETTI = [0xff70a6, 0xffd166, 0x56cfe1, 0x80ed99, 0xb388eb];

/** Schermata della vittoria: podio, coppa, statistiche e classifica. */
export class EndScene extends Phaser.Scene {
  private keys: string[] = [];
  /** texture della volta precedente: si eliminano solo quando nessuno le mostra più */
  private static old: string[] = [];

  constructor() {
    super('end');
  }

  create(data: EndData) {
    hiDpi(this);
    for (const k of EndScene.old) if (this.textures.exists(k)) this.textures.remove(k);
    this.keys = [];
    EndScene.old = this.keys;
    const g = this.add.graphics();
    g.fillGradientStyle(0x3a1d4a, 0x3a1d4a, 0x120e18, 0x120e18, 1);
    g.fillRect(0, 0, W, H);
    // fasci di luce da palco
    const beams = this.add.graphics();
    beams.fillStyle(0xfff3c4, 0.06);
    beams.fillTriangle(W / 2 - 20, 0, W / 2 - 170, 500, W / 2 + 130, 500);
    beams.fillTriangle(W / 2 + 20, 0, W / 2 + 170, 500, W / 2 - 130, 500);

    this.confetti();

    const rows = data.rows;
    const win = rows[0];
    const m = Math.floor(data.time / 60);
    const s = Math.floor(data.time % 60)
      .toString()
      .padStart(2, '0');

    // --- titolo
    const title = !data.hasWinner ? 'FINE PARTITA' : data.playerWon ? 'HAI VINTO!' : `VINCE ${firstName(win).toUpperCase()}!`;
    const t = this.add
      .text(W / 2, 62, title, {
        fontFamily: FONT_BOLD,
        fontSize: title.length > 14 ? '38px' : '46px',
        color: '#ffd166',
        stroke: '#000000',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setShadow(0, 0, '#ff70a6', 18, true, true)
      .setResolution(2)
      .setScale(0.4);
    this.tweens.add({ targets: t, scale: 1, duration: 500, ease: 'Back.Out' });
    const sub = data.byPoints ? 'vittoria ai punti: meno cartellini di tutti' : data.hasWinner ? "l'ultimo rimasto serio" : '';
    this.add.text(W / 2, 106, sub, { fontFamily: FONT, fontSize: '17px', color: '#ffffff' }).setOrigin(0.5).setResolution(2);

    // --- podio
    const baseY = 452;
    const steps = [
      { idx: 1, x: W / 2 - 150, h: 86, col: 0xb8c1cc, label: '2' },
      { idx: 0, x: W / 2, h: 128, col: 0xffd166, label: '1' },
      { idx: 2, x: W / 2 + 150, h: 58, col: 0xcd8b5a, label: '3' },
    ];
    for (const st of steps) {
      const r = rows[st.idx];
      if (!r) continue;
      const top = baseY - st.h;
      const box = this.add.graphics();
      box.fillStyle(st.col);
      box.fillRoundedRect(st.x - 66, top, 132, st.h, 6);
      box.fillStyle(0xffffff, 0.18);
      box.fillRect(st.x - 66, top, 132, 8);
      box.fillStyle(0x000000, 0.18);
      box.fillRect(st.x + 40, top + 8, 26, st.h - 8);
      this.add
        .text(st.x, top + st.h / 2 + 4, st.label, { fontFamily: FONT_BOLD, fontSize: '40px', color: '#120e18' })
        .setOrigin(0.5)
        .setAlpha(0.55)
        .setResolution(2);
      // il personaggio sul gradino
      const key = `end-${st.idx}-${Date.now()}`;
      this.keys.push(key);
      makeCharTexture(this, key, r.look, st.idx === 0 ? 'laugh' : 'smile');
      const sc = st.idx === 0 ? 0.72 : 0.58;
      const img = this.add.image(st.x, top + 2, key).setOrigin(0.5, 1).setScale(sc, sc * r.look.height);
      if (st.idx === 0) this.tweens.add({ targets: img, y: top - 6, yoyo: true, repeat: -1, duration: 420, ease: 'Sine.InOut' });
      this.add
        .text(st.x, baseY + 14, r.isPlayer ? `${firstName(r)} (tu)` : firstName(r), {
          fontFamily: FONT_BOLD,
          fontSize: '16px',
          color: r.isPlayer ? '#7ff6ff' : '#ffffff',
        })
        .setOrigin(0.5, 0)
        .setResolution(2);
      this.add
        .text(st.x, baseY + 36, `${r.laughs} risate`, { fontFamily: FONT, fontSize: '12px', color: '#cccccc' })
        .setOrigin(0.5, 0)
        .setResolution(2);
      // la coppa sopra la testa (84 = altezza del personaggio, la texture è a 2×)
      if (st.idx === 0 && data.hasWinner) this.trophy(st.x, top + 2 - 84 * 2 * sc * r.look.height - 44);
    }

    // --- statistiche
    const box = this.add.graphics();
    box.fillStyle(0x000000, 0.35);
    box.fillRoundedRect(24, 510, W - 48, 86, 10);
    const stats = [
      `Partita durata ${m}:${s}`,
      win ? `${firstName(win)}: ${win.laughs} risate provocate, ${win.warnings} cartellin${win.warnings === 1 ? 'o' : 'i'}` : '',
      data.playerWon
        ? 'Sei rimasto serio fino alla fine!'
        : `Tu: ${data.pos}° posto su ${rows.length}${data.guest ? ' (sei anche rientrato come ospite)' : ''}`,
    ];
    this.add
      .text(W / 2, 553, stats.filter(Boolean).join('\n'), { fontFamily: FONT, fontSize: '15px', color: '#ffffff', align: 'center', lineSpacing: 5 })
      .setOrigin(0.5)
      .setResolution(2);

    // --- resto della classifica in due colonne
    const rest = rows.slice(3, 12);
    rest.forEach((r, i) => {
      const col = i < 5 ? 0 : 1;
      const x = col === 0 ? 34 : W / 2 + 10;
      const y = 612 + (i % 5) * 25;
      const c = r.isPlayer ? '#7ff6ff' : '#dddddd';
      this.add.text(x, y, `${i + 4}. ${firstName(r)}${r.isPlayer ? ' (tu)' : ''}`, { fontFamily: FONT, fontSize: '15px', color: c }).setResolution(2);
      this.add
        .text(x + 220, y, `${r.laughs}`, { fontFamily: FONT, fontSize: '15px', color: c })
        .setOrigin(1, 0)
        .setResolution(2);
    });
    if (rest.length) this.add.text(W - 34, 738, 'numero = risate provocate', { fontFamily: FONT, fontSize: '11px', color: '#888888' }).setOrigin(1, 0).setResolution(2);

    // --- pulsanti
    const again = this.add.rectangle(W / 2, 806, W - 80, 76, 0xef476f).setStrokeStyle(4, 0xffffff).setInteractive({ useHandCursor: true });
    this.add.text(W / 2, 806, 'RIGIOCA', { fontFamily: FONT_BOLD, fontSize: '28px', color: '#fff' }).setOrigin(0.5).setResolution(2);
    again.on('pointerdown', () => {
      audio.click();
      this.scene.start('game');
    });
    const menu = this.add.rectangle(W / 2, 892, W - 80, 58, 0x3a2e4d).setStrokeStyle(2, 0xffffff).setInteractive({ useHandCursor: true });
    this.add.text(W / 2, 892, 'MENU', { fontFamily: FONT_BOLD, fontSize: '20px', color: '#fff' }).setOrigin(0.5).setResolution(2);
    menu.on('pointerdown', () => {
      audio.click();
      this.scene.start('menu');
    });

    // --- suoni della vittoria
    audio.fanfare();
    this.time.delayedCall(300, () => audio.applause(data.playerWon ? 3.5 : 2));
    if (data.playerWon) this.time.delayedCall(700, () => audio.laughTrack(0.8));
  }

  /** Coppa d'oro disegnata sopra il vincitore. */
  private trophy(x: number, y: number) {
    const g = this.add.graphics();
    g.fillStyle(0xe9b949);
    g.fillRoundedRect(-14, 26, 28, 8, 2);
    g.fillRect(-4, 14, 8, 14);
    g.fillStyle(0xffd166);
    g.beginPath();
    g.arc(0, -2, 20, 0, Math.PI, false);
    g.closePath();
    g.fillPath();
    g.fillRect(-20, -16, 40, 14);
    g.lineStyle(5, 0xffd166);
    g.beginPath();
    g.arc(-22, -6, 8, Math.PI * 0.5, Math.PI * 1.5, false);
    g.strokePath();
    g.beginPath();
    g.arc(22, -6, 8, Math.PI * 1.5, Math.PI * 0.5, false);
    g.strokePath();
    g.fillStyle(0xffffff, 0.45);
    g.fillEllipse(-8, -8, 6, 12);
    g.setPosition(x, y).setScale(0.2);
    this.tweens.add({ targets: g, scale: 1, duration: 500, delay: 300, ease: 'Back.Out' });
    this.tweens.add({ targets: g, angle: { from: -6, to: 6 }, yoyo: true, repeat: -1, duration: 700, delay: 800 });
  }

  private confetti() {
    for (let i = 0; i < 50; i++) {
      const c = this.add.rectangle(Phaser.Math.Between(0, W), Phaser.Math.Between(-H, 0), 6, 11, Phaser.Utils.Array.GetRandom(CONFETTI));
      this.tweens.add({
        targets: c,
        y: H + 40,
        x: c.x + Phaser.Math.Between(-40, 40),
        angle: 540,
        duration: Phaser.Math.Between(4000, 8000),
        repeat: -1,
        delay: Phaser.Math.Between(0, 3000),
      });
    }
  }

}

function firstName(r: RankRow) {
  return r.name.split(' ')[0];
}

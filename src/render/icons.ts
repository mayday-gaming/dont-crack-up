import Phaser from 'phaser';

/**
 * Oggetti di scena e segnali disegnati in vettoriale (niente emoji).
 * Ogni texture è 2× (64 px per 32 logici).
 */
const S = 2;
type G = Phaser.GameObjects.Graphics;

function tex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void) {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.scaleCanvas(S, S);
  draw(g);
  g.generateTexture(key, w * S, h * S);
  g.destroy();
}

const PROPS: Record<string, (g: G) => void> = {
  banana(g) {
    g.lineStyle(7, 0xf6d743);
    g.beginPath();
    g.arc(16, 6, 16, Math.PI * 0.2, Math.PI * 0.85);
    g.strokePath();
    g.lineStyle(2, 0xc9a227);
    g.beginPath();
    g.arc(16, 6, 13, Math.PI * 0.25, Math.PI * 0.8);
    g.strokePath();
    g.fillStyle(0x5a3a1a);
    g.fillCircle(29, 15, 2);
    g.fillCircle(3, 16, 2);
  },
  trombetta(g) {
    g.fillStyle(0xe9b949);
    g.fillTriangle(18, 16, 30, 7, 30, 25);
    g.fillRect(4, 14, 16, 4);
    g.fillStyle(0xfff1b8);
    g.fillEllipse(30, 16, 4, 18);
    g.fillStyle(0xc28e1f);
    g.fillRect(2, 13, 4, 6);
  },
  gallina(g) {
    g.fillStyle(0xf8f8f8);
    g.fillEllipse(17, 20, 22, 16);
    g.fillCircle(9, 11, 6);
    g.fillStyle(0xe63946);
    g.fillCircle(7, 5, 2.5);
    g.fillCircle(10, 4.5, 2.5);
    g.fillTriangle(5, 14, 8, 14, 6.5, 18);
    g.fillStyle(0xf4a261);
    g.fillTriangle(3, 11, 0, 12.5, 3, 14);
    g.fillStyle(0x111111);
    g.fillCircle(8, 10, 1.3);
    g.fillStyle(0xdddddd);
    g.fillEllipse(20, 18, 10, 6);
  },
  baffi(g) {
    g.fillStyle(0x3b2416);
    g.fillEllipse(10, 16, 14, 7);
    g.fillEllipse(22, 16, 14, 7);
    g.fillCircle(3, 13, 3);
    g.fillCircle(29, 13, 3);
    g.fillStyle(0x6b4a32);
    g.fillEllipse(10, 15, 8, 3);
    g.fillEllipse(22, 15, 8, 3);
  },
  parrucca(g) {
    g.fillStyle(0xb388eb);
    for (const [x, y, r] of [
      [8, 18, 6],
      [16, 12, 7],
      [24, 18, 6],
      [12, 22, 5],
      [20, 23, 5],
      [16, 18, 6],
    ])
      g.fillCircle(x, y, r);
    g.fillStyle(0xd7c2ff);
    g.fillCircle(14, 10, 2.5);
    g.fillCircle(22, 15, 2);
  },
  palloncino(g) {
    g.lineStyle(1.2, 0xdddddd);
    g.lineBetween(16, 22, 15, 31);
    g.fillStyle(0xef476f);
    g.fillEllipse(16, 12, 16, 20);
    g.fillTriangle(14, 22, 18, 22, 16, 25);
    g.fillStyle(0xffffff, 0.6);
    g.fillEllipse(12, 8, 4, 6);
  },
  carta(g) {
    g.fillStyle(0xf1f1f1);
    g.fillRect(6, 9, 20, 16);
    g.fillEllipse(16, 25, 20, 7);
    g.fillStyle(0xffffff);
    g.fillEllipse(16, 9, 20, 7);
    g.fillStyle(0xc9b79c);
    g.fillEllipse(16, 9, 7, 3);
    g.fillStyle(0xf1f1f1);
    g.fillRect(24, 14, 6, 12);
  },
  spaghetti(g) {
    g.fillStyle(0xffffff);
    g.fillEllipse(16, 22, 30, 12);
    g.lineStyle(1.6, 0xf2cc60);
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(10 + i * 3, 18, 5, Math.PI, Math.PI * 2);
      g.strokePath();
    }
    g.fillStyle(0xd62828);
    g.fillCircle(16, 15, 4);
    g.fillStyle(0x52b788);
    g.fillCircle(18, 13, 1.5);
  },
  occhiali(g) {
    g.lineStyle(3, 0x111111);
    g.strokeCircle(9, 16, 7);
    g.strokeCircle(23, 16, 7);
    g.lineBetween(15, 15, 17, 15);
    g.fillStyle(0x9ad1ff, 0.45);
    g.fillCircle(9, 16, 6);
    g.fillCircle(23, 16, 6);
  },
  pentola(g) {
    g.fillStyle(0x9aa5b1);
    g.fillRoundedRect(5, 12, 22, 14, 4);
    g.fillStyle(0x6c757d);
    g.fillRect(1, 15, 5, 3);
    g.fillRect(26, 15, 5, 3);
    g.fillStyle(0xb8c1cc);
    g.fillEllipse(16, 12, 24, 6);
    g.fillStyle(0x495057);
    g.fillCircle(16, 9, 2);
  },
  ananas(g) {
    g.fillStyle(0x2d6a4f);
    g.fillTriangle(16, 0, 12, 11, 20, 11);
    g.fillTriangle(9, 3, 13, 12, 16, 10);
    g.fillTriangle(23, 3, 19, 12, 16, 10);
    g.fillStyle(0xf4a300);
    g.fillEllipse(16, 21, 16, 20);
    g.lineStyle(1, 0xb36b00, 0.9);
    for (let i = -2; i <= 2; i++) {
      g.lineBetween(10 + i * 4, 13, 18 + i * 4, 29);
      g.lineBetween(22 + i * 4, 13, 14 + i * 4, 29);
    }
  },
  papera(g) {
    g.fillStyle(0xffd166);
    g.fillEllipse(17, 22, 22, 13);
    g.fillCircle(10, 12, 7);
    g.fillStyle(0xf77f00);
    g.fillEllipse(3, 13, 7, 4);
    g.fillStyle(0x111111);
    g.fillCircle(9, 10, 1.4);
    g.fillStyle(0xf2b134);
    g.fillEllipse(20, 20, 9, 5);
  },
  mistero(g) {
    g.fillStyle(0xff70a6);
    g.fillRect(4, 12, 24, 18);
    g.fillStyle(0xe85d93);
    g.fillRect(2, 8, 28, 6);
    g.fillStyle(0xffd166);
    g.fillRect(14, 8, 4, 22);
    g.fillEllipse(11, 6, 9, 6);
    g.fillEllipse(21, 6, 9, 6);
    g.fillStyle(0xffffff);
    g.fillRect(21, 17, 2, 2);
    g.lineStyle(1.8, 0xffffff);
    g.beginPath();
    g.arc(22, 15, 2.5, Math.PI * 1.1, Math.PI * 2.3);
    g.strokePath();
  },
};

export function makeIcons(scene: Phaser.Scene) {
  for (const [id, draw] of Object.entries(PROPS)) tex(scene, `prop-${id}`, 32, 32, draw);

  // nuvoletta "sta parlando"
  tex(scene, 'ic-talk', 24, 20, (g) => {
    g.fillStyle(0xffffff);
    g.fillRoundedRect(1, 1, 22, 13, 5);
    g.fillTriangle(6, 13, 11, 13, 5, 19);
    g.fillStyle(0x444444);
    for (const x of [7, 12, 17]) g.fillCircle(x, 7.5, 1.6);
  });
  // segnale di attacco in arrivo
  tex(scene, 'ic-alert', 20, 28, (g) => {
    g.fillStyle(0xef476f);
    g.fillRoundedRect(2, 1, 16, 26, 7);
    g.fillStyle(0xffffff);
    g.fillRoundedRect(8, 5, 4, 11, 2);
    g.fillCircle(10, 21, 2.4);
  });
  // goccia di sudore
  tex(scene, 'ic-sweat', 10, 14, (g) => {
    g.fillStyle(0x9ad1ff);
    g.fillTriangle(5, 0, 1, 8, 9, 8);
    g.fillCircle(5, 9, 4);
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(3.6, 8.2, 1.2);
  });
  // lacrima di risata
  tex(scene, 'ic-tear', 8, 10, (g) => {
    g.fillStyle(0x7fd1ff);
    g.fillTriangle(4, 0, 1, 6, 7, 6);
    g.fillCircle(4, 6.5, 3);
  });
  // segnalino di scena teatrale
  tex(scene, 'ic-scene', 22, 22, (g) => {
    g.fillStyle(0xffd166);
    g.fillCircle(11, 11, 10);
    g.fillStyle(0x3a2e4d);
    g.fillCircle(7.5, 9, 1.8);
    g.fillCircle(14.5, 9, 1.8);
    g.lineStyle(2, 0x3a2e4d);
    g.beginPath();
    g.arc(11, 12, 5, Math.PI * 0.15, Math.PI * 0.85);
    g.strokePath();
  });
  // faccia seria del logo
  tex(scene, 'ic-serious', 100, 100, (g) => {
    g.fillStyle(0xf2b134);
    g.fillCircle(50, 52, 46);
    g.fillStyle(0xffd166);
    g.fillCircle(50, 48, 44);
    g.fillStyle(0x3a2412);
    g.fillEllipse(35, 40, 9, 13);
    g.fillEllipse(65, 40, 9, 13);
    g.fillRoundedRect(30, 66, 40, 7, 3.5);
    g.fillStyle(0xffffff, 0.5);
    g.fillEllipse(30, 24, 18, 9);
  });
}

export function propKey(id: string) {
  return `prop-${id}`;
}

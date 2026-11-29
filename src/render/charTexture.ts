import Phaser from 'phaser';
import type { Look, Species } from '../data/characters';

export const CHAR_W = 48;
export const CHAR_H = 84;
const RES = 2; // texture a doppia risoluzione
/** spazio extra in alto per cappelli e travestimenti alti */
export const PAD = 18;

type Mood = 'flat' | 'smile' | 'laugh';
type G = Phaser.GameObjects.Graphics;

function shade(c: number, f: number) {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * f));
  const b = Math.min(255, Math.round((c & 255) * f));
  return (r << 16) | (g << 8) | b;
}

/** Occhi e bocca, uguali per tutte le specie: è la faccia (seria) che conta. */
function face(g: G, cx: number, cy: number, mood: Mood, opt: { gap?: number; eye?: number; big?: boolean; mouthDy?: number } = {}) {
  const gap = opt.gap ?? 4.5;
  const er = opt.eye ?? 1.8;
  const my = cy + (opt.mouthDy ?? 6);
  if (opt.big) {
    g.fillStyle(0xffffff);
    g.fillCircle(cx - gap, cy, er + 2.6);
    g.fillCircle(cx + gap, cy, er + 2.6);
  }
  if (mood === 'laugh') {
    g.lineStyle(1.9, 0x161616);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(cx + s * gap, cy + 1, er + 0.8, Math.PI * 1.1, Math.PI * 1.9);
      g.strokePath();
    }
    g.fillStyle(0x5a1a1a);
    g.fillEllipse(cx, my, 9, 6.5);
    g.fillStyle(0xff8fa3);
    g.fillEllipse(cx, my + 1.6, 5, 2.4);
  } else {
    g.fillStyle(0x161616);
    g.fillCircle(cx - gap, cy, er);
    g.fillCircle(cx + gap, cy, er);
    g.fillStyle(0xffffff);
    g.fillCircle(cx - gap + 0.6, cy - 0.6, er * 0.35);
    g.fillCircle(cx + gap + 0.6, cy - 0.6, er * 0.35);
    g.lineStyle(1.7, 0x3a1a1a);
    if (mood === 'smile') {
      g.beginPath();
      g.arc(cx, my - 3, 4, Math.PI * 0.15, Math.PI * 0.85);
      g.strokePath();
    } else g.lineBetween(cx - 3, my, cx + 3, my);
  }
}

export interface Anchor {
  fx: number; // centro faccia
  fy: number;
  top: number; // sommità della testa
  neck: number; // y del collo (papillon)
  headR: number;
}

function feet(g: G, color: number, y = 78, spread = 6) {
  g.fillStyle(color);
  g.fillEllipse(24 - spread, y, 10, 5);
  g.fillEllipse(24 + spread, y, 10, 5);
}

function body(g: G, look: Look, y0: number, h: number, w = 24) {
  g.fillStyle(look.color);
  g.fillRoundedRect(24 - w / 2, y0, w, h, 9);
  g.fillStyle(look.color2, 0.9);
  g.fillEllipse(24, y0 + h * 0.55, w * 0.6, h * 0.6);
}

const DRAW: Record<Species, (g: G, l: Look, m: Mood) => Anchor> = {
  gatto(g, l, m) {
    g.lineStyle(4, l.color);
    g.beginPath();
    g.arc(40, 62, 9, Math.PI * 0.5, Math.PI * 1.6, true);
    g.strokePath();
    body(g, l, 44, 34);
    feet(g, shade(l.color, 0.8));
    g.fillStyle(l.color);
    g.fillTriangle(12, 26, 15, 9, 22, 19);
    g.fillTriangle(36, 26, 33, 9, 26, 19);
    g.fillStyle(0xff9fb2);
    g.fillTriangle(14.5, 22, 16, 13, 20, 19);
    g.fillTriangle(33.5, 22, 32, 13, 28, 19);
    g.fillStyle(l.color);
    g.fillCircle(24, 30, 13);
    g.lineStyle(1, 0x222222, 0.6);
    g.lineBetween(10, 33, 17, 34);
    g.lineBetween(38, 33, 31, 34);
    face(g, 24, 29, m);
    g.fillStyle(0xff7f9b);
    g.fillTriangle(22.5, 32, 25.5, 32, 24, 33.8);
    return { fx: 24, fy: 29, top: 14, neck: 44, headR: 13 };
  },
  cane(g, l, m) {
    body(g, l, 44, 34);
    feet(g, shade(l.color, 0.8));
    g.fillStyle(l.color);
    g.fillCircle(24, 30, 13);
    g.fillStyle(shade(l.color, 0.6));
    g.fillEllipse(11, 31, 8, 17);
    g.fillEllipse(37, 31, 8, 17);
    g.fillStyle(l.color2);
    g.fillEllipse(24, 36, 14, 9);
    face(g, 24, 27, m, { mouthDy: 12 });
    g.fillStyle(0x1b1b1b);
    g.fillEllipse(24, 33, 6, 4);
    return { fx: 24, fy: 27, top: 17, neck: 44, headR: 13 };
  },
  orso(g, l, m) {
    body(g, l, 42, 36, 30);
    feet(g, shade(l.color, 0.75), 78, 8);
    g.fillStyle(l.color);
    g.fillCircle(12, 18, 6);
    g.fillCircle(36, 18, 6);
    g.fillStyle(l.color2);
    g.fillCircle(12, 18, 3);
    g.fillCircle(36, 18, 3);
    g.fillStyle(l.color);
    g.fillCircle(24, 30, 14);
    g.fillStyle(l.color2);
    g.fillEllipse(24, 36, 13, 9);
    face(g, 24, 27, m, { mouthDy: 12 });
    g.fillStyle(0x1b1b1b);
    g.fillEllipse(24, 33, 5, 3.5);
    return { fx: 24, fy: 27, top: 16, neck: 42, headR: 14 };
  },
  coniglio(g, l, m) {
    body(g, l, 48, 30);
    feet(g, shade(l.color, 0.85), 78, 7);
    g.fillStyle(l.color);
    g.fillRoundedRect(14, 2, 7, 26, 3.5);
    g.fillRoundedRect(27, 2, 7, 26, 3.5);
    g.fillStyle(0xff9fb2);
    g.fillRoundedRect(16, 5, 3, 19, 1.5);
    g.fillRoundedRect(29, 5, 3, 19, 1.5);
    g.fillStyle(l.color);
    g.fillCircle(24, 36, 12);
    face(g, 24, 34, m);
    if (m !== 'laugh') {
      g.fillStyle(0xffffff);
      g.fillRect(22.5, 41, 3, 3);
    }
    return { fx: 24, fy: 34, top: 24, neck: 48, headR: 12 };
  },
  rana(g, l, m) {
    g.fillStyle(shade(l.color, 0.8));
    g.fillEllipse(12, 76, 14, 6);
    g.fillEllipse(36, 76, 14, 6);
    g.fillStyle(l.color);
    g.fillEllipse(24, 60, 32, 34);
    g.fillStyle(l.color2);
    g.fillEllipse(24, 64, 20, 22);
    g.fillStyle(l.color);
    g.fillEllipse(24, 44, 38, 26);
    g.fillCircle(15, 34, 7.5);
    g.fillCircle(33, 34, 7.5);
    face(g, 24, 34, m, { gap: 9, eye: 2.4, big: true, mouthDy: 14 });
    return { fx: 24, fy: 34, top: 26, neck: 56, headR: 17 };
  },
  pinguino(g, l, m) {
    feet(g, 0xf4a261, 79, 6);
    g.fillStyle(l.color);
    g.fillEllipse(24, 52, 30, 52);
    g.fillEllipse(8, 56, 7, 20);
    g.fillEllipse(40, 56, 7, 20);
    g.fillStyle(0xffffff);
    g.fillEllipse(24, 58, 20, 36);
    g.fillEllipse(24, 34, 18, 14);
    face(g, 24, 32, m, { mouthDy: 9 });
    g.fillStyle(0xf4a261);
    g.fillTriangle(20.5, 36, 27.5, 36, 24, 40.5);
    return { fx: 24, fy: 32, top: 26, neck: 44, headR: 12 };
  },
  gufo(g, l, m) {
    feet(g, 0xe9c46a, 79, 5);
    g.fillStyle(l.color);
    g.fillEllipse(24, 50, 32, 54);
    g.fillTriangle(9, 30, 12, 14, 19, 26);
    g.fillTriangle(39, 30, 36, 14, 29, 26);
    g.fillStyle(l.color2);
    g.fillEllipse(24, 60, 20, 26);
    g.fillStyle(0xfff3c4);
    g.fillCircle(17.5, 36, 7);
    g.fillCircle(30.5, 36, 7);
    face(g, 24, 36, m, { gap: 6.5, eye: 2.6, mouthDy: 9 });
    g.fillStyle(0xe9a23b);
    g.fillTriangle(22, 41, 26, 41, 24, 45);
    return { fx: 24, fy: 36, top: 24, neck: 48, headR: 15 };
  },
  polpo(g, l, m) {
    g.fillStyle(shade(l.color, 0.85));
    for (let i = 0; i < 5; i++) {
      const x = 10 + i * 7;
      g.fillRoundedRect(x - 3, 52, 6, 24 + (i % 2) * 3, 3);
      g.fillCircle(x + (i % 2 ? 2 : -2), 76 + (i % 2) * 3, 3.2);
    }
    g.fillStyle(l.color);
    g.fillEllipse(24, 40, 34, 36);
    g.fillStyle(l.color2, 0.8);
    g.fillCircle(14, 30, 2.5);
    g.fillCircle(33, 27, 2);
    g.fillCircle(30, 48, 1.8);
    face(g, 24, 42, m, { gap: 6, eye: 2.4, big: true });
    return { fx: 24, fy: 42, top: 22, neck: 56, headR: 17 };
  },
  robot(g, l, m) {
    g.fillStyle(0x555b66);
    g.fillRect(16, 64, 6, 13);
    g.fillRect(26, 64, 6, 13);
    feet(g, 0x333840, 78, 6);
    g.fillStyle(l.color);
    g.fillRoundedRect(12, 42, 24, 24, 4);
    g.fillStyle(l.color2);
    g.fillRect(17, 48, 14, 6);
    g.fillStyle(0xef476f);
    g.fillCircle(20, 58, 1.8);
    g.fillStyle(0x80ed99);
    g.fillCircle(28, 58, 1.8);
    g.fillStyle(shade(l.color, 0.8));
    g.fillRect(6, 44, 5, 16);
    g.fillRect(37, 44, 5, 16);
    g.lineStyle(2, 0x777777);
    g.lineBetween(24, 14, 24, 6);
    g.fillStyle(0xef476f);
    g.fillCircle(24, 5, 3);
    g.fillStyle(l.color);
    g.fillRoundedRect(10, 14, 28, 26, 5);
    g.fillStyle(0x1b2430);
    g.fillRoundedRect(13, 18, 22, 17, 3);
    // faccia digitale
    g.fillStyle(0x56cfe1);
    if (m === 'laugh') {
      g.fillRect(16, 22, 5, 1.8);
      g.fillRect(27, 22, 5, 1.8);
      g.fillRect(19, 28, 10, 4);
    } else {
      g.fillRect(17, 21, 4, 4);
      g.fillRect(27, 21, 4, 4);
      if (m === 'smile') {
        g.fillRect(19, 30, 10, 1.8);
        g.fillRect(18, 28.5, 2, 2);
        g.fillRect(28, 28.5, 2, 2);
      } else g.fillRect(19, 30, 10, 1.8);
    }
    return { fx: 24, fy: 23, top: 14, neck: 42, headR: 14 };
  },
  alieno(g, l, m) {
    body(g, l, 46, 30, 18);
    feet(g, shade(l.color, 0.8), 78, 5);
    g.lineStyle(1.8, shade(l.color, 0.7));
    g.lineBetween(18, 16, 13, 4);
    g.lineBetween(30, 16, 35, 4);
    g.fillStyle(0xffd166);
    g.fillCircle(13, 4, 2.8);
    g.fillCircle(35, 4, 2.8);
    g.fillStyle(l.color);
    g.fillEllipse(24, 30, 30, 30);
    if (m === 'laugh') face(g, 24, 30, m, { gap: 6.5 });
    else {
      g.fillStyle(0x111111);
      g.fillEllipse(17.5, 29, 8, 11);
      g.fillEllipse(30.5, 29, 8, 11);
      g.fillStyle(0xffffff);
      g.fillCircle(19, 26, 1.6);
      g.fillCircle(32, 26, 1.6);
      g.lineStyle(1.5, 0x1a1a1a);
      if (m === 'smile') {
        g.beginPath();
        g.arc(24, 34, 3, Math.PI * 0.15, Math.PI * 0.85);
        g.strokePath();
      } else g.lineBetween(22, 38, 26, 38);
    }
    return { fx: 24, fy: 29, top: 15, neck: 46, headR: 15 };
  },
  fantasma(g, l, m) {
    g.fillStyle(l.color, 0.95);
    g.fillCircle(24, 32, 16);
    g.fillRect(8, 32, 32, 36);
    for (let i = 0; i < 4; i++) g.fillCircle(12 + i * 8, 68, 4.2);
    g.fillStyle(0xff9fb2, 0.5);
    g.fillCircle(14, 38, 3);
    g.fillCircle(34, 38, 3);
    if (m === 'laugh') face(g, 24, 32, m, { gap: 6 });
    else {
      g.fillStyle(0x161616);
      g.fillEllipse(18, 31, 5, 8);
      g.fillEllipse(30, 31, 5, 8);
      g.fillStyle(0x161616);
      if (m === 'smile') {
        g.lineStyle(1.7, 0x161616);
        g.beginPath();
        g.arc(24, 36, 4, Math.PI * 0.15, Math.PI * 0.85);
        g.strokePath();
      } else g.fillEllipse(24, 41, 5, 3);
    }
    return { fx: 24, fy: 31, top: 16, neck: 50, headR: 16 };
  },
  fungo(g, l, m) {
    feet(g, shade(l.color2, 0.75), 79, 6);
    g.fillStyle(l.color2);
    g.fillRoundedRect(13, 38, 22, 40, 9);
    g.fillStyle(l.color);
    g.fillEllipse(24, 32, 46, 30);
    g.fillStyle(0xffffff);
    g.fillCircle(13, 30, 4);
    g.fillCircle(25, 23, 4.5);
    g.fillCircle(35, 31, 3.5);
    g.fillCircle(20, 37, 2.2);
    face(g, 24, 52, m);
    return { fx: 24, fy: 52, top: 17, neck: 64, headR: 20 };
  },
  dinosauro(g, l, m) {
    g.fillStyle(l.color);
    g.fillTriangle(30, 60, 46, 74, 30, 72);
    body(g, l, 42, 36, 26);
    feet(g, shade(l.color, 0.75), 78, 7);
    g.fillStyle(l.color2);
    for (let i = 0; i < 4; i++) g.fillTriangle(34, 22 + i * 10, 40, 26 + i * 10, 34, 30 + i * 10);
    g.fillStyle(l.color);
    g.fillRoundedRect(10, 16, 28, 26, 11);
    g.fillStyle(shade(l.color, 0.7));
    g.fillCircle(14, 34, 1.3);
    g.fillCircle(18, 34, 1.3);
    face(g, 24, 25, m, { mouthDy: 9 });
    return { fx: 24, fy: 25, top: 16, neck: 42, headR: 13 };
  },
  maiale(g, l, m) {
    body(g, l, 44, 34, 28);
    feet(g, shade(l.color, 0.7), 78, 7);
    g.fillStyle(shade(l.color, 0.85));
    g.fillTriangle(11, 22, 14, 12, 21, 19);
    g.fillTriangle(37, 22, 34, 12, 27, 19);
    g.fillStyle(l.color);
    g.fillCircle(24, 31, 14);
    face(g, 24, 26, m, { mouthDy: 15 });
    g.fillStyle(shade(l.color, 0.8));
    g.fillEllipse(24, 33, 12, 8);
    g.fillStyle(0x7a3b4a);
    g.fillEllipse(21.5, 33, 2.4, 3.2);
    g.fillEllipse(26.5, 33, 2.4, 3.2);
    return { fx: 24, fy: 26, top: 17, neck: 44, headR: 14 };
  },
};

function accessory(g: G, a: Anchor, kind: number) {
  switch (kind) {
    case 1: // occhiali
      g.lineStyle(1.5, 0x111111);
      g.strokeCircle(a.fx - 4.5, a.fy, 3.8);
      g.strokeCircle(a.fx + 4.5, a.fy, 3.8);
      g.lineBetween(a.fx - 0.7, a.fy, a.fx + 0.7, a.fy);
      break;
    case 2: // cappello a cilindro
      g.fillStyle(0x1b1b1b);
      g.fillRect(a.fx - 10, a.top - 1, 20, 3);
      g.fillRect(a.fx - 6.5, a.top - 12, 13, 12);
      g.fillStyle(0xd62828);
      g.fillRect(a.fx - 6.5, a.top - 4, 13, 2);
      break;
    case 3: // cappellino da festa
      g.fillStyle(0xff70a6);
      g.fillTriangle(a.fx - 6, a.top + 1, a.fx + 6, a.top + 1, a.fx + 1, a.top - 14);
      g.fillStyle(0xffd166);
      g.fillCircle(a.fx + 1, a.top - 14, 2.5);
      break;
    case 4: // papillon
      g.fillStyle(0xd62828);
      g.fillTriangle(a.fx, a.neck + 1, a.fx - 6, a.neck - 2, a.fx - 6, a.neck + 4);
      g.fillTriangle(a.fx, a.neck + 1, a.fx + 6, a.neck - 2, a.fx + 6, a.neck + 4);
      g.fillCircle(a.fx, a.neck + 1, 1.6);
      break;
    case 5: // cuffie
      g.lineStyle(2.5, 0x222222);
      g.beginPath();
      g.arc(a.fx, a.fy, a.headR, Math.PI * 1.05, Math.PI * 1.95);
      g.strokePath();
      g.fillStyle(0x222222);
      g.fillRoundedRect(a.fx - a.headR - 3, a.fy - 4, 5, 9, 2);
      g.fillRoundedRect(a.fx + a.headR - 2, a.fy - 4, 5, 9, 2);
      break;
  }
}

/** Disegna una creatura e la salva come texture. */
export interface CostumeDef {
  id: string;
  name: string;
  hat: boolean;
  cape?: number;
  draw: (g: G, a: Anchor) => void;
}

/** Travestimenti dell'armadio: si disegnano sopra (e il mantello dietro) a qualsiasi specie. */
export const COSTUMES: CostumeDef[] = [
  {
    id: 'pirata',
    name: 'pirata',
    hat: true,
    draw(g, a) {
      g.fillStyle(0x1b1b1b);
      g.fillTriangle(a.fx - 14, a.top + 2, a.fx + 14, a.top + 2, a.fx, a.top - 12);
      g.fillEllipse(a.fx, a.top + 1, 30, 6);
      g.fillStyle(0xffffff);
      g.fillCircle(a.fx, a.top - 4, 2.4);
      g.fillStyle(0x111111);
      g.fillCircle(a.fx + 4.5, a.fy, 3.4);
      g.lineStyle(1.2, 0x111111);
      g.lineBetween(a.fx - 10, a.fy - 5, a.fx + 12, a.fy - 2);
    },
  },
  {
    id: 'chef',
    name: 'cuoco',
    hat: true,
    draw(g, a) {
      g.fillStyle(0xffffff);
      g.fillRect(a.fx - 8, a.top - 8, 16, 9);
      g.fillCircle(a.fx - 6, a.top - 10, 6);
      g.fillCircle(a.fx + 6, a.top - 10, 6);
      g.fillCircle(a.fx, a.top - 14, 7);
      g.lineStyle(1, 0xdddddd);
      g.lineBetween(a.fx - 8, a.top - 1, a.fx + 8, a.top - 1);
    },
  },
  {
    id: 're',
    name: 're',
    hat: true,
    cape: 0xb5179e,
    draw(g, a) {
      g.fillStyle(0xffd166);
      g.fillRect(a.fx - 9, a.top - 6, 18, 7);
      g.fillTriangle(a.fx - 9, a.top - 6, a.fx - 5, a.top - 6, a.fx - 7, a.top - 13);
      g.fillTriangle(a.fx - 2, a.top - 6, a.fx + 2, a.top - 6, a.fx, a.top - 15);
      g.fillTriangle(a.fx + 5, a.top - 6, a.fx + 9, a.top - 6, a.fx + 7, a.top - 13);
      g.fillStyle(0xef476f);
      g.fillCircle(a.fx, a.top - 3, 1.8);
    },
  },
  {
    id: 'clown',
    name: 'clown',
    hat: false,
    draw(g, a) {
      const cols = [0xef476f, 0xffd166, 0x56cfe1, 0x80ed99];
      for (let i = 0; i < 6; i++) {
        g.fillStyle(cols[i % 4]);
        g.fillCircle(a.fx - a.headR + 2 + (i % 2) * 3, a.top + 2 + i * 2.5, 4);
        g.fillCircle(a.fx + a.headR - 2 - (i % 2) * 3, a.top + 2 + i * 2.5, 4);
      }
      g.fillStyle(0xe63946);
      g.fillCircle(a.fx, a.fy + 3.5, 3.6);
      g.fillStyle(0xffffff, 0.7);
      g.fillCircle(a.fx - 1, a.fy + 2.4, 1);
    },
  },
  {
    id: 'mago',
    name: 'mago',
    hat: true,
    cape: 0x3a0ca3,
    draw(g, a) {
      g.fillStyle(0x3a0ca3);
      g.fillTriangle(a.fx - 11, a.top + 2, a.fx + 11, a.top + 2, a.fx + 3, a.top - 22);
      g.fillEllipse(a.fx, a.top + 2, 28, 5);
      g.fillStyle(0xffd166);
      g.fillCircle(a.fx - 2, a.top - 6, 1.6);
      g.fillCircle(a.fx + 3, a.top - 13, 1.3);
      g.fillCircle(a.fx + 4, a.top - 2, 1.1);
    },
  },
  {
    id: 'eroe',
    name: 'supereroe',
    hat: false,
    cape: 0xd62828,
    draw(g, a) {
      g.fillStyle(0x1d3557);
      g.fillRoundedRect(a.fx - 11, a.fy - 3.5, 22, 7, 3);
      g.fillStyle(0xffffff);
      g.fillCircle(a.fx - 4.5, a.fy, 1.8);
      g.fillCircle(a.fx + 4.5, a.fy, 1.8);
    },
  },
  {
    id: 'diva',
    name: 'diva',
    hat: false,
    draw(g, a) {
      g.fillStyle(0xff70a6);
      for (let i = 0; i < 9; i++) g.fillCircle(a.fx - 14 + i * 3.5, a.neck + 1 + Math.sin(i) * 1.5, 3.4);
      g.fillStyle(0x111111);
      g.fillRoundedRect(a.fx - 10, a.fy - 3, 8.5, 6, 2.5);
      g.fillRoundedRect(a.fx + 1.5, a.fy - 3, 8.5, 6, 2.5);
      g.lineStyle(1.2, 0x111111);
      g.lineBetween(a.fx - 2, a.fy - 1, a.fx + 2, a.fy - 1);
    },
  },
  {
    id: 'vichingo',
    name: 'vichingo',
    hat: true,
    draw(g, a) {
      g.fillStyle(0xf1ece2);
      g.fillTriangle(a.fx - 10, a.top + 1, a.fx - 17, a.top - 12, a.fx - 6, a.top - 3);
      g.fillTriangle(a.fx + 10, a.top + 1, a.fx + 17, a.top - 12, a.fx + 6, a.top - 3);
      g.fillStyle(0x8d99ae);
      g.fillEllipse(a.fx, a.top + 1, 24, 14);
      g.fillStyle(0x6c757d);
      g.fillRect(a.fx - 12, a.top + 3, 24, 3);
    },
  },
  {
    id: 'astronauta',
    name: 'astronauta',
    hat: true,
    draw(g, a) {
      g.fillStyle(0xbde0fe, 0.3);
      g.fillCircle(a.fx, a.fy - 2, a.headR + 6);
      g.lineStyle(2, 0xffffff, 0.9);
      g.strokeCircle(a.fx, a.fy - 2, a.headR + 6);
      g.fillStyle(0xffffff, 0.7);
      g.fillEllipse(a.fx - 6, a.fy - 10, 6, 3);
    },
  },
  {
    id: 'cowboy',
    name: 'cowboy',
    hat: true,
    draw(g, a) {
      g.fillStyle(0x8d5a3b);
      g.fillEllipse(a.fx, a.top + 1, 34, 7);
      g.fillRoundedRect(a.fx - 8, a.top - 10, 16, 11, 4);
      g.fillStyle(0x4a3528);
      g.fillRect(a.fx - 8, a.top - 2, 16, 2);
    },
  },
];

export function costumeById(id?: string) {
  return COSTUMES.find((c) => c.id === id);
}

function cape(g: G, color: number) {
  g.fillStyle(color);
  g.fillTriangle(24, 40, 6, 80, 42, 80);
  g.fillStyle(0x000000, 0.18);
  g.fillTriangle(24, 46, 14, 80, 34, 80);
}

export function makeCharTexture(scene: Phaser.Scene, key: string, look: Look, mood: Mood = 'flat'): Anchor {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.scaleCanvas(RES, RES);
  g.translateCanvas(0, PAD);
  const cos = costumeById(look.costume);
  if (cos?.cape) cape(g, cos.cape);
  const a = DRAW[look.species](g, look, mood);
  accessory(g, a, cos?.hat && (look.accessory === 2 || look.accessory === 3 || look.accessory === 5) ? 0 : look.accessory);
  cos?.draw(g, a);
  g.generateTexture(key, CHAR_W * RES, (CHAR_H + PAD) * RES);
  g.destroy();
  return a;
}

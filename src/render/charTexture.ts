import Phaser from 'phaser';
import type { Look } from '../data/characters';

export const CHAR_W = 48;
export const CHAR_H = 84;

/** Disegna un personaggio a strati e lo salva come texture. */
export function makeCharTexture(scene: Phaser.Scene, key: string, look: Look, mouth: 'flat' | 'smile' | 'laugh' = 'flat') {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const hx = 24;
  const hy = 23;

  // gambe e scarpe
  g.fillStyle(look.pants);
  g.fillRect(16, 58, 7, 20);
  g.fillRect(25, 58, 7, 20);
  g.fillStyle(0x1b1b1b);
  g.fillRoundedRect(13, 75, 11, 6, 2);
  g.fillRoundedRect(24, 75, 11, 6, 2);

  // capelli dietro (lunghi)
  if (look.hair === 3) {
    g.fillStyle(look.hairColor);
    g.fillRoundedRect(hx - 13, hy - 9, 26, 30, 9);
  }

  // corpo e braccia
  g.fillStyle(look.shirt);
  g.fillRoundedRect(12, 34, 24, 28, 7);
  g.fillRoundedRect(6, 36, 8, 21, 4);
  g.fillRoundedRect(34, 36, 8, 21, 4);
  g.fillStyle(0xffffff, 0.12);
  g.fillRoundedRect(14, 36, 8, 22, 4);

  // mani, collo, testa
  g.fillStyle(look.skin);
  g.fillCircle(10, 58, 3.8);
  g.fillCircle(38, 58, 3.8);
  g.fillRect(hx - 3, 30, 6, 6);
  g.fillCircle(hx, hy, 11);

  // capelli davanti
  g.fillStyle(look.hairColor);
  switch (look.hair) {
    case 1: // corti
      g.fillEllipse(hx, hy - 7, 23, 10);
      g.fillRect(hx - 11, hy - 8, 3, 7);
      g.fillRect(hx + 8, hy - 8, 3, 7);
      break;
    case 2: // ciuffo
      g.fillEllipse(hx + 2, hy - 11, 26, 12);
      g.fillEllipse(hx + 8, hy - 14, 12, 8);
      break;
    case 3: // lunghi
      g.fillEllipse(hx, hy - 7, 24, 11);
      break;
    case 4: // ricci
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        g.fillCircle(hx + Math.cos(a) * 10, hy - 2 + Math.sin(a) * 10, 5);
      }
      break;
    case 5: // chignon
      g.fillEllipse(hx, hy - 7, 23, 10);
      g.fillCircle(hx, hy - 15, 6);
      break;
    default: // calvo: riflesso
      g.fillStyle(0xffffff, 0.25);
      g.fillEllipse(hx - 4, hy - 7, 7, 4);
  }

  // occhi
  g.fillStyle(0x161616);
  if (mouth === 'laugh') {
    g.lineStyle(1.8, 0x161616);
    g.beginPath();
    g.arc(hx - 4, hy + 1, 2.4, Math.PI * 1.1, Math.PI * 1.9);
    g.strokePath();
    g.beginPath();
    g.arc(hx + 4, hy + 1, 2.4, Math.PI * 1.1, Math.PI * 1.9);
    g.strokePath();
  } else {
    g.fillCircle(hx - 4, hy, 1.7);
    g.fillCircle(hx + 4, hy, 1.7);
  }
  // bocca
  if (mouth === 'laugh') {
    g.fillStyle(0x5a1a1a);
    g.fillEllipse(hx, hy + 6, 9, 6);
    g.fillStyle(0xffffff);
    g.fillRect(hx - 4, hy + 3.5, 8, 1.6);
  } else if (mouth === 'smile') {
    g.lineStyle(1.6, 0x5a2a2a);
    g.beginPath();
    g.arc(hx, hy + 3, 4, Math.PI * 0.15, Math.PI * 0.85);
    g.strokePath();
  } else {
    g.lineStyle(1.6, 0x5a2a2a);
    g.lineBetween(hx - 3, hy + 6, hx + 3, hy + 6);
  }

  // accessori
  switch (look.accessory) {
    case 1: // occhiali
      g.lineStyle(1.5, 0x111111);
      g.strokeCircle(hx - 4, hy, 3.6);
      g.strokeCircle(hx + 4, hy, 3.6);
      g.lineBetween(hx - 0.5, hy, hx + 0.5, hy);
      break;
    case 2: // cappello
      g.fillStyle(0x1b1b1b);
      g.fillRect(hx - 13, hy - 11, 26, 3);
      g.fillRect(hx - 8, hy - 21, 16, 11);
      g.fillStyle(0xd62828);
      g.fillRect(hx - 8, hy - 13, 16, 2);
      break;
    case 3: // baffi
      g.fillStyle(look.hairColor === 0xe8e8e8 ? 0xcccccc : look.hairColor);
      g.fillEllipse(hx - 3, hy + 4, 7, 3);
      g.fillEllipse(hx + 3, hy + 4, 7, 3);
      break;
    case 4: // papillon
      g.fillStyle(0xd62828);
      g.fillTriangle(hx, 35, hx - 6, 32, hx - 6, 38);
      g.fillTriangle(hx, 35, hx + 6, 32, hx + 6, 38);
      break;
    case 5: // cuffie
      g.lineStyle(2.5, 0x222222);
      g.beginPath();
      g.arc(hx, hy, 12, Math.PI, 0);
      g.strokePath();
      g.fillStyle(0x222222);
      g.fillRoundedRect(hx - 14, hy - 3, 5, 8, 2);
      g.fillRoundedRect(hx + 9, hy - 3, 5, 8, 2);
      break;
  }

  g.generateTexture(key, CHAR_W, CHAR_H);
  g.destroy();
}

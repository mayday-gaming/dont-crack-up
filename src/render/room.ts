import Phaser from 'phaser';
import { AREAS, DOOR, GAP, GH, Grid, GW, PARTITIONS, TILE_H, TILE_W, toScreen } from '../systems/iso';

const WALL_H = 120;
const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);

function shade(c: number, f: number) {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * f));
  const b = Math.min(255, Math.round((c & 255) * f));
  return (r << 16) | (g << 8) | b;
}

function boxRect(scene: Phaser.Scene, x0: number, y0: number, x1: number, y1: number, h: number, color: number, depth: number, z0 = 0) {
  const g = scene.add.graphics();
  const p = (x: number, y: number, z: number) => {
    const s = toScreen(x, y);
    return V(s.x, s.y - z);
  };
  const top = [p(x0, y0, h), p(x1, y0, h), p(x1, y1, h), p(x0, y1, h)];
  g.fillStyle(shade(color, 0.72));
  g.fillPoints([p(x1, y0, h), p(x1, y1, h), p(x1, y1, z0), p(x1, y0, z0)], true);
  g.fillStyle(shade(color, 0.55));
  g.fillPoints([p(x0, y1, h), p(x1, y1, h), p(x1, y1, z0), p(x0, y1, z0)], true);
  g.fillStyle(color);
  g.fillPoints(top, true);
  g.lineStyle(1, shade(color, 1.25), 0.6);
  g.strokePoints(top, true);
  g.setDepth(depth);
  return g;
}

const depthOf = (tx: number, ty: number, d = -2) => toScreen(tx, ty).y + TILE_H / 2 + d;

/** Un arredo che occupa una casella (bloccata). */
function piece(scene: Phaser.Scene, grid: Grid, tx: number, ty: number, h: number, color: number, inset = 0.06) {
  const a = 0.5 - inset;
  grid.block(tx, ty);
  return boxRect(scene, tx - a, ty - a, tx + a, ty + a, h, color, depthOf(tx, ty));
}

function label(scene: Phaser.Scene, x: number, y: number, text: string, color: string, size: number, rot: number, depth: number) {
  return scene.add
    .text(x, y, text, { fontFamily: '"Arial Black", system-ui, sans-serif', fontSize: `${size}px`, color })
    .setOrigin(0.5)
    .setRotation(rot)
    .setShadow(0, 0, color, 10, true, true)
    .setDepth(depth)
    .setResolution(3);
}

/**
 * Pavimento e pareti non cambiano mai: li "cuociamo" in una texture
 * (a 2× per restare nitidi), così non vengono ridisegnati a ogni frame.
 */
function bake(scene: Phaser.Scene, objs: Phaser.GameObjects.Graphics[], depth: number) {
  const rt = scene.add.renderTexture(0, 0, 2500, 1500).setOrigin(0).setScale(0.5).setDepth(depth);
  for (const o of objs) {
    o.setScale(2);
    rt.draw(o, 0, 0);
    o.destroy();
  }
  return rt;
}

export interface Seat {
  tx: number;
  ty: number;
  h: number; // altezza della seduta
  name: string;
  by: unknown | null;
}

export type ThingKind = 'armadio' | 'pianoforte' | 'jukebox' | 'frigo' | 'palco';
export interface Thing {
  kind: ThingKind;
  name: string;
  tiles: { tx: number; ty: number }[];
}

export interface RoomInfo {
  seats: Seat[];
  things: Thing[];
  /** il punto dove ci si esibisce, al centro del palco */
  stage: Seat;
}

function tag(scene: Phaser.Scene, tx: number, ty: number, h: number, text: string) {
  const c = toScreen(tx, ty);
  scene.add
    .text(c.x, c.y - h - 10, text, {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '10px',
      color: '#ffffff',
      backgroundColor: '#00000088',
      padding: { x: 4, y: 2 },
    })
    .setOrigin(0.5, 1)
    .setAlpha(0.85)
    .setDepth(8000)
    .setResolution(3);
}

export function buildRoom(scene: Phaser.Scene, grid: Grid): RoomInfo {
  const seats: Seat[] = [];
  const things: Thing[] = [];
  const ang = Math.atan2(TILE_H / 2, TILE_W / 2);
  const e = -0.5;

  // --- pavimento, area per area
  const floor = scene.add.graphics().setDepth(-2000);
  for (let x = 0; x < GW; x++) {
    for (let y = 0; y < GH; y++) {
      const c = toScreen(x, y);
      const area = AREAS.find((a) => x >= a.x0 && x <= a.x1);
      const col = area ? area.floor[(x + y) % 2] : 0x2a2236;
      floor.fillStyle(col);
      floor.fillPoints([V(c.x, c.y - TILE_H / 2), V(c.x + TILE_W / 2, c.y), V(c.x, c.y + TILE_H / 2), V(c.x - TILE_W / 2, c.y)], true);
    }
  }
  // tappeto del salotto
  const rug = [toScreen(1.5, 5.5), toScreen(6.5, 5.5), toScreen(6.5, 10.5), toScreen(1.5, 10.5)].map((p) => V(p.x, p.y));
  floor.fillStyle(0x7a2e3a, 0.55);
  floor.fillPoints(rug, true);
  floor.lineStyle(3, 0xe0a94a, 0.5);
  floor.strokePoints(rug, true);
  // nomi delle aree scritti sul pavimento
  for (const a of AREAS) {
    const c = toScreen((a.x0 + a.x1) / 2, GH - 1.3);
    scene.add
      .text(c.x, c.y, a.name.toUpperCase(), { fontFamily: '"Arial Black", system-ui, sans-serif', fontSize: '20px', color: '#ffffff' })
      .setOrigin(0.5)
      .setRotation(ang)
      .setAlpha(0.16)
      .setDepth(-1900)
      .setResolution(3);
  }

  // --- pareti esterne
  const walls = scene.add.graphics().setDepth(-1500);
  const L0 = toScreen(e, e);
  const L1 = toScreen(e, GH - 0.5);
  const R1 = toScreen(GW - 0.5, e);
  walls.fillStyle(0x5b3f6e);
  walls.fillPoints([V(L0.x, L0.y), V(L1.x, L1.y), V(L1.x, L1.y - WALL_H), V(L0.x, L0.y - WALL_H)], true);
  // parete di fondo colorata per area
  const wallCol = [0x6e4d84, 0x3f6f6a, 0x7a4656];
  AREAS.forEach((a, i) => {
    const s0 = toScreen(i === 0 ? e : a.x0 - 1, e);
    const s1 = toScreen(i === AREAS.length - 1 ? GW - 0.5 : a.x1 + 1, e);
    walls.fillStyle(wallCol[i]);
    walls.fillPoints([V(s0.x, s0.y), V(s1.x, s1.y), V(s1.x, s1.y - WALL_H), V(s0.x, s0.y - WALL_H)], true);
  });
  walls.lineStyle(6, 0x2d2038);
  walls.lineBetween(L0.x, L0.y - 3, L1.x, L1.y - 3);
  walls.lineBetween(L0.x, L0.y - 3, R1.x, R1.y - 3);
  walls.lineStyle(2, 0xb08fc8, 0.7);
  walls.lineBetween(L0.x, L0.y - WALL_H, L1.x, L1.y - WALL_H);
  walls.lineBetween(L0.x, L0.y - WALL_H, R1.x, R1.y - WALL_H);
  walls.lineBetween(L0.x, L0.y, L0.x, L0.y - WALL_H);
  walls.lineBetween(R1.x, R1.y, R1.x, R1.y - WALL_H);

  // quadri sulla parete sinistra
  for (const t of [1.6, 7.2]) {
    const a = toScreen(e, t);
    const b = toScreen(e, t + 1.6);
    walls.fillStyle(0xe0a94a);
    walls.fillPoints([V(a.x, a.y - 95), V(b.x, b.y - 95), V(b.x, b.y - 45), V(a.x, a.y - 45)], true);
    walls.fillStyle(t < 5 ? 0x2a9d8f : 0xe76f51);
    walls.fillPoints([V(a.x - 4, a.y - 91), V(b.x + 4, b.y - 91), V(b.x + 4, b.y - 49), V(a.x - 4, a.y - 49)], true);
  }

  // porta d'ingresso (salotto)
  const d0 = toScreen(DOOR.tx - 0.42, e);
  const d1 = toScreen(DOOR.tx + 0.42, e);
  walls.fillStyle(0x3b2416);
  walls.fillPoints([V(d0.x, d0.y), V(d1.x, d1.y), V(d1.x, d1.y - 82), V(d0.x, d0.y - 82)], true);
  walls.fillStyle(0xe0a94a);
  walls.fillCircle(d1.x - 8, d1.y - 40, 2.5);
  const ds = toScreen(DOOR.tx, e);
  label(scene, ds.x, ds.y - 96, 'ENTRATA', '#ffd166', 11, ang, -1400);

  // insegne
  const n1 = toScreen(1.6, e);
  label(scene, n1.x + 6, n1.y - 86, 'NON RIDERE', '#ff70a6', 17, ang, -1400);
  const n2 = toScreen(e, 5.2);
  label(scene, n2.x, n2.y - 100, 'RESTA SERIO', '#56cfe1', 15, -ang, -1400);
  const n3 = toScreen(11.5, e);
  label(scene, n3.x, n3.y - 96, 'CUCINA', '#80ed99', 17, ang, -1400);
  const n4 = toScreen(19, e);
  label(scene, n4.x, n4.y - 96, 'SALA GIOCHI', '#ffd166', 17, ang, -1400);

  bake(scene, [floor, walls], -2000);

  // --- muretti divisori con passaggio
  for (const px of PARTITIONS) {
    for (let ty = 0; ty < GH; ty++) {
      if (GAP.includes(ty)) continue;
      grid.block(px, ty);
      boxRect(scene, px - 0.18, ty - 0.5, px + 0.18, ty + 0.5, 46, 0x8a6aa0, depthOf(px, ty));
    }
    // stipiti del passaggio
    for (const ty of [GAP[0] - 0.5, GAP[GAP.length - 1] + 0.5]) {
      const s = toScreen(px, ty);
      const g = scene.add.graphics().setDepth(s.y + 2);
      g.fillStyle(0xe0a94a);
      g.fillRect(s.x - 3, s.y - 56, 6, 56);
    }
  }

  // --- SALOTTO
  for (const ty of [3, 4, 5]) {
    seats.push({ tx: 0, ty, h: 18, name: 'divano', by: null });
    piece(scene, grid, 0, ty, 18, 0xb0413e);
    boxRect(scene, -0.44, ty - 0.44, -0.2, ty + 0.44, 40, 0x8f3431, depthOf(0, ty, -3));
  }
  piece(scene, grid, 3, 7, 12, 0x5a4636);
  piece(scene, grid, 4, 7, 12, 0x5a4636);
  piece(scene, grid, 6, 10, 20, 0x3e7cb1);
  seats.push({ tx: 6, ty: 10, h: 20, name: 'poltrona', by: null });
  plant(scene, grid, 0, 0);
  lamp(scene, grid, 0, 10);
  // armadio dei travestimenti
  for (const tx of [1, 2]) piece(scene, grid, tx, 0, 78, 0x7b4b2a);
  {
    const g = scene.add.graphics().setDepth(depthOf(2, 0, 1));
    const a = toScreen(1, 0);
    const b = toScreen(2, 0);
    g.fillStyle(0xbde0fe, 0.5);
    g.fillRect(a.x + 4, a.y - 66, 16, 40);
    g.fillStyle(0xffd166);
    g.fillCircle(b.x + 4, b.y - 40, 2);
    g.fillCircle(b.x + 12, b.y - 36, 2);
    g.lineStyle(1, 0x3b2416);
    g.lineBetween(b.x + 8, b.y - 70, b.x + 8, b.y - 12);
  }
  things.push({ kind: 'armadio', name: 'Armadio dei travestimenti', tiles: [{ tx: 1, ty: 0 }, { tx: 2, ty: 0 }] });
  tag(scene, 1.5, 0, 82, 'ARMADIO');
  // libreria
  for (const tx of [6, 7]) {
    piece(scene, grid, tx, 0, 60, 0x6b4a32);
  }
  for (const tx of [6, 7]) {
    const c = toScreen(tx, 0);
    const g = scene.add.graphics().setDepth(depthOf(tx, 0, -1));
    const cols = [0xe76f51, 0x2a9d8f, 0xe9c46a, 0x8ac926, 0x6a4c93];
    for (let i = 0; i < 5; i++) {
      g.fillStyle(cols[i]);
      g.fillRect(c.x + 2 + i * 4, c.y - 40 + (i % 2) * 2, 3, 10);
      g.fillRect(c.x + 2 + i * 4, c.y - 24 - (i % 2) * 2, 3, 9);
    }
  }

  // --- CUCINA
  for (const tx of [9, 10, 11, 12, 13]) piece(scene, grid, tx, 0, 34, 0xd8d2c4);
  {
    // fornelli e lavello sul bancone
    const g = scene.add.graphics().setDepth(depthOf(13, 0, 1));
    for (const tx of [10, 12]) {
      const c = toScreen(tx, 0);
      g.fillStyle(0x222222);
      g.fillEllipse(c.x, c.y - 34, 18, 9);
      g.lineStyle(2, 0xef476f, 0.8);
      g.strokeEllipse(c.x, c.y - 34, 12, 6);
    }
    const s = toScreen(11, 0);
    g.fillStyle(0x9ad1d4);
    g.fillEllipse(s.x, s.y - 34, 22, 10);
  }
  piece(scene, grid, 14, 0, 74, 0xf1faee); // frigo
  things.push({ kind: 'frigo', name: 'Frigo', tiles: [{ tx: 14, ty: 0 }] });
  tag(scene, 14, 0, 78, 'FRIGO');
  {
    const c = toScreen(14, 0);
    const g = scene.add.graphics().setDepth(depthOf(14, 0, 1));
    g.lineStyle(2, 0x9aa5b1);
    g.lineBetween(c.x + 18, c.y - 60, c.x + 18, c.y - 40);
    g.lineBetween(c.x + 18, c.y - 30, c.x + 18, c.y - 18);
  }
  for (const [tx, ty] of [
    [11, 7],
    [12, 7],
    [11, 8],
    [12, 8],
  ])
    piece(scene, grid, tx, ty, 24, 0xc9965f);
  {
    const g = scene.add.graphics().setDepth(depthOf(12, 8, 1));
    for (const [tx, ty, icon] of [
      [11, 7, 0xf4a261],
      [12, 8, 0xe63946],
    ] as const) {
      const c = toScreen(tx, ty);
      g.fillStyle(0xffffff);
      g.fillEllipse(c.x, c.y - 24, 18, 9);
      g.fillStyle(icon);
      g.fillCircle(c.x, c.y - 25, 4);
    }
  }
  piece(scene, grid, 9, 11, 30, 0x2a9d8f); // dispensa
  for (const [tx, ty] of [
    [10, 7],
    [13, 8],
  ]) {
    piece(scene, grid, tx, ty, 14, 0x8d5a3b, 0.16);
    seats.push({ tx, ty, h: 14, name: 'sedia', by: null });
  }

  // --- SALA GIOCHI
  for (const [tx, ty] of [
    [18, 4],
    [19, 4],
    [18, 5],
    [19, 5],
  ])
    piece(scene, grid, tx, ty, 22, 0x2d6a4f);
  {
    const a = toScreen(17.6, 4.98);
    const b = toScreen(19.4, 4.98);
    const g = scene.add.graphics().setDepth(depthOf(19, 5, 1));
    g.lineStyle(2, 0xffffff, 0.9);
    g.lineBetween(a.x, a.y - 22, b.x, b.y - 22);
    g.fillStyle(0xffffff);
    const ball = toScreen(18.4, 4.4);
    g.fillCircle(ball.x, ball.y - 24, 2.5);
  }
  // pianoforte
  for (const ty of [1, 2]) piece(scene, grid, 22, ty, 44, 0x161616);
  things.push({ kind: 'pianoforte', name: 'Pianoforte', tiles: [{ tx: 22, ty: 1 }, { tx: 22, ty: 2 }] });
  tag(scene, 22, 1.5, 50, 'PIANOFORTE');
  {
    const a = toScreen(21.58, 0.6);
    const b = toScreen(21.58, 2.4);
    const g = scene.add.graphics().setDepth(depthOf(22, 2, 1));
    g.fillStyle(0xffffff);
    g.fillPoints([V(a.x, a.y - 30), V(b.x, b.y - 30), V(b.x, b.y - 24), V(a.x, a.y - 24)], true);
  }
  // cabinato arcade e jukebox
  piece(scene, grid, 16, 0, 70, 0x3a0ca3);
  piece(scene, grid, 20, 0, 60, 0xb5179e);
  things.push({ kind: 'jukebox', name: 'Jukebox', tiles: [{ tx: 20, ty: 0 }] });
  tag(scene, 20, 0, 64, 'JUKEBOX');
  {
    const g = scene.add.graphics().setDepth(depthOf(20, 0, 1));
    const c1 = toScreen(16, 0);
    g.fillStyle(0x56cfe1);
    g.fillRect(c1.x + 4, c1.y - 56, 20, 14);
    const c2 = toScreen(20, 0);
    g.fillStyle(0xffd166, 0.9);
    g.fillCircle(c2.x + 14, c2.y - 44, 8);
    g.fillStyle(0xff70a6, 0.8);
    g.fillCircle(c2.x + 14, c2.y - 44, 4);
  }
  // pouf
  for (const [tx, ty, col] of [
    [20, 9, 0xff9f1c],
    [21, 10, 0x56cfe1],
    [17, 10, 0x80ed99],
  ] as const) {
    piece(scene, grid, tx, ty, 12, col, 0.12);
    seats.push({ tx, ty, h: 12, name: 'pouf', by: null });
  }
  plant(scene, grid, 22, 11);

  // --- PALCO (sala giochi): pedana, sipario e riflettori
  const stageTiles: { tx: number; ty: number }[] = [];
  for (let tx = 20; tx <= 22; tx++)
    for (let ty = 5; ty <= 7; ty++) {
      stageTiles.push({ tx, ty });
      grid.block(tx, ty);
      boxRect(scene, tx - 0.5, ty - 0.5, tx + 0.5, ty + 0.5, 14, 0x9c6644, depthOf(tx, ty, -4));
    }
  {
    // sipario sul lato di fondo del palco
    for (let tx = 20; tx <= 22; tx++) boxRect(scene, tx - 0.5, 4.38, tx + 0.5, 4.5, 92, 0xb0413e, depthOf(tx, 4, -6), 0);
    const g = scene.add.graphics().setDepth(depthOf(22, 4, -5));
    g.lineStyle(2, 0x7a1f2b, 0.8);
    for (let x = 19.7; x <= 22.4; x += 0.35) {
      const a = toScreen(x, 4.38);
      g.lineBetween(a.x, a.y - 4, a.x, a.y - 88);
    }
    const top0 = toScreen(19.5, 4.38);
    const top1 = toScreen(22.5, 4.38);
    g.fillStyle(0xe0a94a);
    g.fillPoints([V(top0.x, top0.y - 92), V(top1.x, top1.y - 92), V(top1.x, top1.y - 84), V(top0.x, top0.y - 84)], true);
    // luci a pavimento sul bordo del palco
    const lights = scene.add.graphics().setDepth(depthOf(22, 7, 2));
    for (let tx = 20; tx <= 22; tx++) {
      const c = toScreen(tx, 7.45);
      lights.fillStyle(0xffd166, 0.95);
      lights.fillCircle(c.x, c.y - 14, 2.5);
    }
  }
  things.push({ kind: 'palco', name: 'Palco', tiles: stageTiles });
  tag(scene, 21, 4.5, 100, 'PALCO');
  const stage: Seat = { tx: 21, ty: 6, h: 14, name: 'palco', by: null };
  return { seats, things, stage };
}

function plant(scene: Phaser.Scene, grid: Grid, tx: number, ty: number) {
  piece(scene, grid, tx, ty, 14, 0x9c6644);
  const c = toScreen(tx, ty);
  const g = scene.add.graphics();
  g.fillStyle(0x2d6a4f);
  g.fillCircle(c.x, c.y - 34, 16);
  g.fillStyle(0x40916c);
  g.fillCircle(c.x - 8, c.y - 42, 11);
  g.fillCircle(c.x + 9, c.y - 40, 10);
  g.fillStyle(0x52b788);
  g.fillCircle(c.x + 2, c.y - 52, 9);
  g.setDepth(depthOf(tx, ty, -1));
}

function lamp(scene: Phaser.Scene, grid: Grid, tx: number, ty: number) {
  piece(scene, grid, tx, ty, 6, 0x444444);
  const c = toScreen(tx, ty);
  const g = scene.add.graphics();
  g.fillStyle(0x222222);
  g.fillRect(c.x - 2, c.y - 70, 4, 66);
  g.fillStyle(0xf6e7b4);
  g.fillTriangle(c.x - 16, c.y - 66, c.x + 16, c.y - 66, c.x, c.y - 92);
  g.fillStyle(0xfff3c4, 0.15);
  g.fillCircle(c.x, c.y - 70, 40);
  g.setDepth(depthOf(tx, ty, -1));
}

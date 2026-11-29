import Phaser from 'phaser';
import { DOOR, GRID, Grid, TILE_H, TILE_W, toScreen } from '../systems/iso';

const WALL_H = 120;

function corner(tx: number, ty: number) {
  // angolo (tx, ty) espresso in coordinate di "spigolo" (−0.5 = bordo)
  return toScreen(tx, ty);
}

function shade(c: number, f: number) {
  const r = Math.min(255, Math.round(((c >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((c >> 8) & 255) * f));
  const b = Math.min(255, Math.round((c & 255) * f));
  return (r << 16) | (g << 8) | b;
}

/** Un parallelepipedo isometrico su una singola casella. */
function boxRect(scene: Phaser.Scene, x0: number, y0: number, x1: number, y1: number, h: number, color: number, depth: number) {
  const g = scene.add.graphics();
  const p = (x: number, y: number, z: number) => {
    const s = toScreen(x, y);
    return new Phaser.Math.Vector2(s.x, s.y - z);
  };
  const top = [p(x0, y0, h), p(x1, y0, h), p(x1, y1, h), p(x0, y1, h)];
  // faccia destra (+tx)
  g.fillStyle(shade(color, 0.72));
  g.fillPoints([p(x1, y0, h), p(x1, y1, h), p(x1, y1, 0), p(x1, y0, 0)], true);
  // faccia sinistra (+ty)
  g.fillStyle(shade(color, 0.55));
  g.fillPoints([p(x0, y1, h), p(x1, y1, h), p(x1, y1, 0), p(x0, y1, 0)], true);
  g.fillStyle(color);
  g.fillPoints(top, true);
  g.lineStyle(1, shade(color, 1.25), 0.6);
  g.strokePoints(top, true);
  g.setDepth(depth);
  return g;
}

function boxTile(scene: Phaser.Scene, tx: number, ty: number, h: number, color: number, inset = 0.06) {
  const a = 0.5 - inset;
  return boxRect(scene, tx - a, ty - a, tx + a, ty + a, h, color, toScreen(tx, ty).y + TILE_H / 2 - 2);
}

export function buildRoom(scene: Phaser.Scene, grid: Grid) {
  // --- pavimento
  const floor = scene.add.graphics().setDepth(-2000);
  for (let x = 0; x < GRID; x++) {
    for (let y = 0; y < GRID; y++) {
      const c = toScreen(x, y);
      const col = (x + y) % 2 === 0 ? 0x3a2e4d : 0x433657;
      floor.fillStyle(col);
      floor.fillPoints(
        [
          new Phaser.Math.Vector2(c.x, c.y - TILE_H / 2),
          new Phaser.Math.Vector2(c.x + TILE_W / 2, c.y),
          new Phaser.Math.Vector2(c.x, c.y + TILE_H / 2),
          new Phaser.Math.Vector2(c.x - TILE_W / 2, c.y),
        ],
        true,
      );
    }
  }
  // tappeto centrale
  const rug = [corner(3.5, 3.5), corner(8.5, 3.5), corner(8.5, 8.5), corner(3.5, 8.5)].map(
    (p) => new Phaser.Math.Vector2(p.x, p.y),
  );
  floor.fillStyle(0x7a2e3a, 0.55);
  floor.fillPoints(rug, true);
  floor.lineStyle(3, 0xe0a94a, 0.5);
  floor.strokePoints(rug, true);

  // --- pareti
  const walls = scene.add.graphics().setDepth(-1500);
  const e = -0.5;
  const L0 = corner(e, e);
  const L1 = corner(e, GRID - 0.5);
  const R1 = corner(GRID - 0.5, e);
  const v = (x: number, y: number) => new Phaser.Math.Vector2(x, y);
  walls.fillStyle(0x5b3f6e);
  walls.fillPoints([v(L0.x, L0.y), v(L1.x, L1.y), v(L1.x, L1.y - WALL_H), v(L0.x, L0.y - WALL_H)], true);
  walls.fillStyle(0x6e4d84);
  walls.fillPoints([v(L0.x, L0.y), v(R1.x, R1.y), v(R1.x, R1.y - WALL_H), v(L0.x, L0.y - WALL_H)], true);
  // battiscopa
  walls.lineStyle(6, 0x2d2038);
  walls.lineBetween(L0.x, L0.y - 3, L1.x, L1.y - 3);
  walls.lineBetween(L0.x, L0.y - 3, R1.x, R1.y - 3);
  walls.lineStyle(2, 0x8f6aa8, 0.8);
  walls.lineBetween(L0.x, L0.y - WALL_H, L1.x, L1.y - WALL_H);
  walls.lineBetween(L0.x, L0.y - WALL_H, R1.x, R1.y - WALL_H);
  walls.lineBetween(L0.x, L0.y, L0.x, L0.y - WALL_H);

  // quadri sulla parete sinistra
  for (const t of [2, 7.5]) {
    const a = corner(e, t);
    const b = corner(e, t + 1.6);
    walls.fillStyle(0xe0a94a);
    walls.fillPoints([v(a.x, a.y - 95), v(b.x, b.y - 95), v(b.x, b.y - 45), v(a.x, a.y - 45)], true);
    walls.fillStyle(t < 5 ? 0x2a9d8f : 0xe76f51);
    walls.fillPoints([v(a.x - 4, a.y - 91), v(b.x + 4, b.y - 91), v(b.x + 4, b.y - 49), v(a.x - 4, a.y - 49)], true);
  }

  // porta sulla parete destra
  const d0 = corner(DOOR.tx - 0.42, e);
  const d1 = corner(DOOR.tx + 0.42, e);
  walls.fillStyle(0x3b2416);
  walls.fillPoints([v(d0.x, d0.y), v(d1.x, d1.y), v(d1.x, d1.y - 82), v(d0.x, d0.y - 82)], true);
  walls.fillStyle(0xe0a94a);
  walls.fillCircle(d1.x - 8, d1.y - 40, 2.5);

  // insegne al neon
  const ang = Math.atan2(TILE_H / 2, TILE_W / 2);
  const s1 = corner(4.2, e);
  scene.add
    .text(s1.x, s1.y - 82, 'NON RIDERE', {
      fontFamily: 'Arial Black, Arial, sans-serif',
      fontSize: '22px',
      color: '#ff70a6',
    })
    .setOrigin(0.5)
    .setRotation(ang)
    .setShadow(0, 0, '#ff70a6', 12, true, true)
    .setDepth(-1400)
    .setResolution(2);
  const s2 = corner(e, 5.4);
  scene.add
    .text(s2.x, s2.y - 100, 'RESTA SERIO', {
      fontFamily: 'Arial Black, Arial, sans-serif',
      fontSize: '16px',
      color: '#56cfe1',
    })
    .setOrigin(0.5)
    .setRotation(-ang)
    .setShadow(0, 0, '#56cfe1', 10, true, true)
    .setDepth(-1400)
    .setResolution(2);

  // --- arredi
  const furn: { tiles: [number, number][]; h: number; color: number; deco?: (g: Phaser.Scene) => void }[] = [
    { tiles: [[0, 3], [0, 4], [0, 5]], h: 18, color: 0xb0413e }, // divano
    { tiles: [[3, 0], [4, 0], [5, 0], [6, 0]], h: 34, color: 0x8a5a3b }, // bancone
    { tiles: [[5, 6], [6, 6]], h: 12, color: 0x5a4636 }, // tavolino
    { tiles: [[9, 8]], h: 20, color: 0x3e7cb1 }, // poltrona
    { tiles: [[11, 0]], h: 14, color: 0x9c6644 }, // vaso
    { tiles: [[0, 0]], h: 14, color: 0x9c6644 }, // vaso
    { tiles: [[0, 10]], h: 6, color: 0x444444 }, // lampada
  ];
  for (const f of furn) {
    for (const [tx, ty] of f.tiles) {
      boxTile(scene, tx, ty, f.h, f.color);
      grid.block(tx, ty);
    }
  }
  // schienale divano
  for (const ty of [3, 4, 5]) {
    boxRect(scene, -0.44, ty - 0.44, -0.2, ty + 0.44, 40, 0x8f3431, toScreen(0, ty).y + TILE_H / 2 - 3);
  }
  // piante
  for (const [tx, ty] of [
    [11, 0],
    [0, 0],
  ]) {
    const c = toScreen(tx, ty);
    const g = scene.add.graphics();
    g.fillStyle(0x2d6a4f);
    g.fillCircle(c.x, c.y - 34, 16);
    g.fillStyle(0x40916c);
    g.fillCircle(c.x - 8, c.y - 42, 11);
    g.fillCircle(c.x + 9, c.y - 40, 10);
    g.fillStyle(0x52b788);
    g.fillCircle(c.x + 2, c.y - 52, 9);
    g.setDepth(c.y + TILE_H / 2 - 1);
  }
  // lampada
  {
    const c = toScreen(0, 10);
    const g = scene.add.graphics();
    g.fillStyle(0x222222);
    g.fillRect(c.x - 2, c.y - 70, 4, 66);
    g.fillStyle(0xf6e7b4);
    g.fillTriangle(c.x - 16, c.y - 66, c.x + 16, c.y - 66, c.x, c.y - 92);
    g.fillStyle(0xfff3c4, 0.15);
    g.fillCircle(c.x, c.y - 70, 40);
    g.setDepth(c.y + TILE_H / 2 - 1);
  }
  // bottiglie sul bancone
  for (const tx of [3, 4.6, 6]) {
    const c = toScreen(tx, 0);
    const g = scene.add.graphics();
    g.fillStyle(tx === 4.6 ? 0x80ed99 : 0x56cfe1, 0.9);
    g.fillRect(c.x - 3, c.y - 52, 6, 16);
    g.fillRect(c.x - 1.5, c.y - 58, 3, 6);
    g.setDepth(c.y + TILE_H / 2);
  }
}

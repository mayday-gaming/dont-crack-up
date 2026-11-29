export const TILE_W = 64;
export const TILE_H = 32;
/** Griglia: 3 aree affiancate lungo tx, separate da muretti con un passaggio. */
export const GW = 23;
export const GH = 12;
export const ORIGIN = { x: 480, y: 172 };
export const DOOR = { tx: 4, ty: 0 };

export interface Area {
  id: string;
  name: string;
  x0: number;
  x1: number;
  floor: [number, number];
}

export const AREAS: Area[] = [
  { id: 'salotto', name: 'Salotto', x0: 0, x1: 7, floor: [0x3a2e4d, 0x433657] },
  { id: 'cucina', name: 'Cucina', x0: 9, x1: 14, floor: [0x31514f, 0x3b5f5c] },
  { id: 'giochi', name: 'Sala giochi', x0: 16, x1: 22, floor: [0x4d2f3a, 0x5a3845] },
];
/** Colonne dei muretti e righe del passaggio. */
export const PARTITIONS = [8, 15];
export const GAP = [4, 5, 6, 7];

export function areaOf(tx: number): Area {
  return AREAS.find((a) => tx >= a.x0 && tx <= a.x1) ?? (tx < 8 ? AREAS[0] : tx < 15 ? AREAS[1] : AREAS[2]);
}

export interface Pt {
  tx: number;
  ty: number;
}

/** Centro della casella (tx, ty) sullo schermo. */
export function toScreen(tx: number, ty: number) {
  return {
    x: ORIGIN.x + ((tx - ty) * TILE_W) / 2,
    y: ORIGIN.y + ((tx + ty) * TILE_H) / 2,
  };
}

export function fromScreen(x: number, y: number): Pt {
  const dx = (x - ORIGIN.x) / (TILE_W / 2);
  const dy = (y - ORIGIN.y) / (TILE_H / 2);
  return { tx: Math.round((dx + dy) / 2), ty: Math.round((dy - dx) / 2) };
}

export const inGrid = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < GW && ty < GH;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.tx - b.tx, a.ty - b.ty);
export const manhattan = (a: Pt, b: Pt) => Math.abs(a.tx - b.tx) + Math.abs(a.ty - b.ty);

export class Grid {
  blocked: boolean[][] = [];
  constructor() {
    for (let x = 0; x < GW; x++) this.blocked.push(new Array(GH).fill(false));
  }
  block(tx: number, ty: number) {
    if (inGrid(tx, ty)) this.blocked[tx][ty] = true;
  }
  walkable(tx: number, ty: number) {
    return inGrid(tx, ty) && !this.blocked[tx][ty];
  }

  /** BFS a 8 direzioni. Restituisce il percorso senza la casella di partenza. */
  path(from: Pt, to: Pt): Pt[] | null {
    if (!this.walkable(to.tx, to.ty)) return null;
    if (from.tx === to.tx && from.ty === to.ty) return [];
    const prev = new Map<number, number>();
    const id = (x: number, y: number) => x * 100 + y;
    const q: Pt[] = [from];
    let head = 0;
    prev.set(id(from.tx, from.ty), -1);
    // 8 direzioni; in diagonale solo se entrambi i lati sono liberi (niente angoli tagliati)
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ];
    while (head < q.length) {
      const c = q[head++];
      if (c.tx === to.tx && c.ty === to.ty) break;
      for (const [dx, dy] of dirs) {
        const nx = c.tx + dx;
        const ny = c.ty + dy;
        if (!this.walkable(nx, ny) || prev.has(id(nx, ny))) continue;
        if (dx && dy && (!this.walkable(c.tx + dx, c.ty) || !this.walkable(c.tx, c.ty + dy))) continue;
        prev.set(id(nx, ny), id(c.tx, c.ty));
        q.push({ tx: nx, ty: ny });
      }
    }
    if (!prev.has(id(to.tx, to.ty))) return null;
    const out: Pt[] = [];
    let cur = id(to.tx, to.ty);
    while (cur !== id(from.tx, from.ty)) {
      out.push({ tx: Math.floor(cur / 100), ty: cur % 100 });
      cur = prev.get(cur)!;
    }
    return out.reverse();
  }
}

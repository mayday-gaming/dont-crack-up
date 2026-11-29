export const TILE_W = 64;
export const TILE_H = 32;
export const GRID = 12;
export const ORIGIN = { x: 480, y: 172 };
export const DOOR = { tx: 9, ty: 0 };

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

export const inGrid = (tx: number, ty: number) => tx >= 0 && ty >= 0 && tx < GRID && ty < GRID;
export const dist = (a: Pt, b: Pt) => Math.hypot(a.tx - b.tx, a.ty - b.ty);
export const manhattan = (a: Pt, b: Pt) => Math.abs(a.tx - b.tx) + Math.abs(a.ty - b.ty);

export class Grid {
  blocked: boolean[][] = [];
  constructor() {
    for (let x = 0; x < GRID; x++) this.blocked.push(new Array(GRID).fill(false));
  }
  block(tx: number, ty: number) {
    if (inGrid(tx, ty)) this.blocked[tx][ty] = true;
  }
  walkable(tx: number, ty: number) {
    return inGrid(tx, ty) && !this.blocked[tx][ty];
  }

  /** BFS a 4 direzioni. Restituisce il percorso senza la casella di partenza. */
  path(from: Pt, to: Pt): Pt[] | null {
    if (!this.walkable(to.tx, to.ty)) return null;
    if (from.tx === to.tx && from.ty === to.ty) return [];
    const prev = new Map<number, number>();
    const id = (x: number, y: number) => x * 100 + y;
    const q: Pt[] = [from];
    prev.set(id(from.tx, from.ty), -1);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (q.length) {
      const c = q.shift()!;
      if (c.tx === to.tx && c.ty === to.ty) break;
      for (const [dx, dy] of dirs) {
        const nx = c.tx + dx;
        const ny = c.ty + dy;
        if (!this.walkable(nx, ny) || prev.has(id(nx, ny))) continue;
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

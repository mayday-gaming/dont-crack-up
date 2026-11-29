import type { CharacterDef, Style } from '../data/characters';
import * as J from '../data/jokes';
import { cap, chance, pick, rand } from '../util';

export type Kind = 'battuta' | 'faccia' | 'imitazione' | 'oggetto' | 'scena' | 'evento';

export interface Gag {
  key: string; // chiave completa (template + riempimenti)
  tpl: string; // chiave del template
  raw: string;
  text: string;
  style: Style;
  kind: Kind;
  power: number;
  tormentone?: boolean;
  fresh?: number;
  prop?: string;
}

export interface Who {
  id: string;
  short: string;
  def?: CharacterDef;
}

const BASE: Record<Kind, number> = {
  battuta: 22,
  faccia: 18,
  imitazione: 24,
  oggetto: 28,
  scena: 34,
  evento: 24,
};

interface Torm {
  tpl: string;
  raw: string;
  style: Style;
  kind: Kind;
  t: number;
}

/** Genera gag combinando pezzi e ricorda cosa è già stato fatto. */
export class GagGen {
  private full = new Map<string, number>();
  private tpls = new Map<string, number>();
  private torm = new Map<string, Torm>();
  now = 0;

  private leastUsed<T>(items: T[], key: (t: T) => string): T {
    let min = Infinity;
    for (const it of items) min = Math.min(min, this.tpls.get(key(it)) ?? 0);
    const best = items.filter((it) => (this.tpls.get(key(it)) ?? 0) <= min);
    return pick(best);
  }

  battuta(style: Style, actor: Who, target: Who | null): Gag {
    const def = actor.def;
    if (def && def.signature.length && def.style === style && chance(0.4)) {
      const pool = def.signature.map((raw, i) => ({ k: `sig:${def.id}:${i}`, raw }));
      const it = this.leastUsed(pool, (p) => p.k);
      return this.fill(it.raw, it.k, style, 'battuta', actor, target);
    }
    const pool = [
      ...J.TEMPLATES[style].map((raw, i) => ({ k: `t:${style}:${i}`, raw })),
      ...(J.ONELINERS[style] ?? []).map((raw, i) => ({ k: `o:${style}:${i}`, raw })),
    ];
    const it = this.leastUsed(pool, (p) => p.k);
    return this.fill(it.raw, it.k, style, 'battuta', actor, target);
  }

  faccia(actor: Who, target: Who | null): Gag {
    const pool = J.FACES.map((f, i) => ({ ...f, k: `f:${i}` }));
    const it = this.leastUsed(pool, (p) => p.k);
    return this.fill(it.text, it.k, it.style, 'faccia', actor, target);
  }

  imitazione(actor: Who, target: Who | null): Gag {
    const pool = J.IMITATIONS.filter((im) => target || !im.who.includes('{T}')).map((im, i) => ({
      raw: `*{A} imita ${im.who}*: ${im.line}`,
      k: `i:${im.who}`,
      i,
    }));
    const it = this.leastUsed(pool, (p) => p.k);
    return this.fill(it.raw, it.k, 'imitatore', 'imitazione', actor, target);
  }

  oggetto(prop: J.PropDef, actor: Who, target: Who | null): Gag {
    const pool = prop.lines.map((raw, i) => ({ raw, k: `p:${prop.id}:${i}` }));
    const it = this.leastUsed(pool, (p) => p.k);
    const g = this.fill(it.raw, it.k, prop.style, 'oggetto', actor, target);
    if (prop.special) g.power *= 1.6;
    g.prop = prop.id;
    return g;
  }

  custom(raw: string, key: string, style: Style, kind: Kind, actor: Who, target: Who | null, power?: number): Gag {
    const g = this.fill(raw, key, style, kind, actor, target);
    if (power) g.power = power * rand(0.9, 1.1);
    return g;
  }

  /** Il tormentone: una gag che ha già fatto ridere, ripresa al momento giusto. */
  tryTormentone(actor: Who, target: Who | null): Gag | null {
    const t = this.torm.get(actor.id);
    if (!t || this.now - t.t < 40) return null;
    this.torm.delete(actor.id);
    const g = this.fill(t.raw, t.tpl, t.style, t.kind, actor, target);
    g.tormentone = true;
    return g;
  }

  hasTormentone(actorId: string): boolean {
    const t = this.torm.get(actorId);
    return !!t && this.now - t.t >= 40;
  }

  addTormentone(actorId: string, g: Gag) {
    if (g.kind === 'scena' || g.kind === 'evento') return;
    this.torm.set(actorId, { tpl: g.tpl, raw: g.raw, style: g.style, kind: g.kind, t: this.now });
  }

  /** Quanto è "fresca" una gag: le ripetizioni fanno meno ridere. */
  freshness(g: Gag): number {
    if (g.tormentone) return 1.8;
    const f = this.full.get(g.key) ?? 0;
    const t = this.tpls.get(g.tpl) ?? 0;
    return (1 / (1 + 1.2 * f)) * Math.max(0.45, 1 - 0.12 * t);
  }

  record(g: Gag) {
    this.full.set(g.key, (this.full.get(g.key) ?? 0) + 1);
    this.tpls.set(g.tpl, (this.tpls.get(g.tpl) ?? 0) + 1);
  }

  private fill(raw: string, tpl: string, style: Style, kind: Kind, actor: Who, target: Who | null): Gag {
    const si = Math.floor(Math.random() * J.SUBJECTS.length);
    const li = Math.floor(Math.random() * J.PLACES.length);
    const usesS = raw.includes('{sogg}');
    const usesL = raw.includes('{luogo}');
    let text = raw
      .replace(/\{A\}/g, actor.short)
      .replace(/\{T\}/g, target ? target.short : 'tutti')
      .replace(/\{sogg\}/g, J.SUBJECTS[si])
      .replace(/\{luogo\}/g, J.PLACES[li]);
    text = cap(text);
    const key = `${tpl}|${usesS ? si : '-'}|${usesL ? li : '-'}`;
    return { key, tpl, raw, text, style, kind, power: BASE[kind] * rand(0.85, 1.15) };
  }
}

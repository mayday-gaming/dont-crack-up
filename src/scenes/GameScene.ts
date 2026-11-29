import Phaser from 'phaser';
import {
  type CharacterDef,
  generateCharacter,
  ICONIC,
  playerDef,
  resetNicks,
  type Style,
  STYLE_COLOR,
  STYLE_LABEL,
  STYLES,
} from '../data/characters';
import * as J from '../data/jokes';
import { Contestant } from '../entities/Contestant';
import { buildRoom } from '../render/room';
import { type Gag, GagGen } from '../systems/gagGen';
import { DOOR, dist, fromScreen, GRID, Grid, inGrid, manhattan, type Pt, toScreen } from '../systems/iso';
import { Resist } from '../ui/Resist';
import { chance, clamp, pick, rand, shuffle, weightedPick } from '../util';

interface FloorProp {
  def: J.PropDef;
  tx: number;
  ty: number;
  icon: Phaser.GameObjects.Text;
}

interface Btn {
  cont: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Rectangle;
  txt: Phaser.GameObjects.Text;
  sub: Phaser.GameObjects.Text;
  action: () => void;
}

type ActionId = 's0' | 's1' | 's2' | 'faccia' | 'imitazione' | 'oggetto' | 'tormentone';

export interface RankRow {
  name: string;
  nick: string;
  isPlayer: boolean;
  laughs: number;
  warnings: number;
}

const FONT = 'Arial, sans-serif';
const REACH = 2;
// l'imitazione ha già il suo pulsante
const PLAYER_STYLES = STYLES.filter((s) => s !== 'imitatore');

export class GameScene extends Phaser.Scene {
  grid!: Grid;
  cast: Contestant[] = [];
  player!: Contestant;
  gen!: GagGen;
  props: FloorProp[] = [];
  resist!: Resist;
  selected: Contestant | null = null;
  playerCd = 0;
  elapsed = 0;
  over = false;
  eliminated: Contestant[] = [];
  nextRegia = 0;
  nextScene = 0;
  lastRegia = '';
  offered: Style[] = [];
  sceneUse = new Map<string, number>();
  guestN = 0;

  // HUD
  hudName!: Phaser.GameObjects.Text;
  hudBar!: Phaser.GameObjects.Graphics;
  hudCount!: Phaser.GameObjects.Text;
  hudTime!: Phaser.GameObjects.Text;
  logText!: Phaser.GameObjects.Text;
  logBuf: string[] = [];
  hint!: Phaser.GameObjects.Text;
  buttons = new Map<ActionId, Btn>();
  info!: Phaser.GameObjects.Container;
  infoText!: Phaser.GameObjects.Text;
  infoTitle!: Phaser.GameObjects.Text;
  infoBg!: Phaser.GameObjects.Rectangle;
  banner!: Phaser.GameObjects.Text;
  dark!: Phaser.GameObjects.Rectangle;
  uiTick = 0;

  constructor() {
    super('game');
  }

  create() {
    this.cast = [];
    this.props = [];
    this.gen = new GagGen();
    this.selected = null;
    this.playerCd = 0;
    this.elapsed = 0;
    this.over = false;
    this.eliminated = [];
    this.nextRegia = rand(38, 50);
    this.nextScene = rand(20, 30);
    this.lastRegia = '';
    this.logBuf = [];
    this.sceneUse = new Map();
    this.buttons = new Map();
    this.offered = shuffle(PLAYER_STYLES).slice(0, 3);

    this.grid = new Grid();
    buildRoom(this, this.grid);

    // --- cast
    const name = ((this.registry.get('playerName') as string) || 'Novellino').slice(0, 14);
    resetNicks();
    const used = new Set<string>([name, ...ICONIC.map((c) => c.name.split(' ')[0])]);
    const defs: CharacterDef[] = [...ICONIC, ...Array.from({ length: 7 }, () => generateCharacter(used))];
    this.player = new Contestant(this, playerDef(name), true, 6, 9);
    this.cast.push(this.player);
    const spots = shuffle(this.allFree()).filter((p) => manhattan(p, this.player.pos) > 1);
    defs.forEach((d, i) => {
      const s = spots[i];
      this.cast.push(new Contestant(this, d, false, s.tx, s.ty));
    });
    for (const c of this.cast) {
      c.cooldown = rand(3, 10);
      c.wander = rand(1, 4);
    }

    // --- oggetti
    for (const p of shuffle(J.PROPS).slice(0, 6)) this.spawnProp(p);

    this.resist = new Resist(this);
    this.buildHud();
    this.input.on('pointerdown', this.onPointer, this);

    this.log('🎬 Si comincia! Chi ride due volte è fuori.');
    this.log('Tocca un concorrente vicino per provare a farlo ridere.');
    this.showBanner('Restate seri.', '#ffd166');
  }

  // ------------------------------------------------------------ helpers

  alive(includeHidden = false) {
    return this.cast.filter((c) => c.alive && (includeHidden || !c.hidden));
  }

  isFree(tx: number, ty: number, except?: Contestant) {
    if (!this.grid.walkable(tx, ty)) return false;
    for (const c of this.cast) {
      if (c === except || !c.alive) continue;
      if (c.tx === tx && c.ty === ty) return false;
      if (c.dest && c.dest.tx === tx && c.dest.ty === ty) return false;
    }
    return true;
  }

  allFree(except?: Contestant): Pt[] {
    const out: Pt[] = [];
    for (let x = 0; x < GRID; x++) for (let y = 0; y < GRID; y++) if (this.isFree(x, y, except)) out.push({ tx: x, ty: y });
    return out;
  }

  freeNear(p: Pt, mover: Contestant, maxR = 2): Pt | null {
    const c = this.allFree(mover).filter((q) => !(q.tx === p.tx && q.ty === p.ty) && manhattan(q, p) <= maxR);
    c.sort((a, b) => manhattan(a, p) - manhattan(b, p) || dist(a, mover.pos) - dist(b, mover.pos));
    for (const q of c.slice(0, 6)) if (this.grid.path(mover.pos, q)) return q;
    return null;
  }

  aggression() {
    return 1 + this.elapsed / 240;
  }

  // ------------------------------------------------------------ props

  spawnProp(def: J.PropDef, at?: Pt) {
    let spot = at;
    if (!spot) {
      const free = this.allFree().filter((p) => !this.props.some((q) => q.tx === p.tx && q.ty === p.ty) && !(p.tx === DOOR.tx && p.ty === DOOR.ty));
      if (!free.length) return;
      spot = pick(free);
    }
    const s = toScreen(spot.tx, spot.ty);
    const icon = this.add
      .text(s.x, s.y + 2, def.icon, { fontSize: def.special ? '30px' : '22px' })
      .setOrigin(0.5, 0.85)
      .setDepth(s.y - 2)
      .setResolution(2);
    this.tweens.add({ targets: icon, y: s.y - 3, yoyo: true, repeat: -1, duration: 700 + Math.random() * 300, ease: 'Sine.InOut' });
    this.props.push({ def, tx: spot.tx, ty: spot.ty, icon });
  }

  tryPickup(c: Contestant) {
    if (c.holding || !c.alive) return;
    const i = this.props.findIndex((p) => p.tx === c.tx && p.ty === c.ty);
    if (i < 0) return;
    const p = this.props[i];
    this.props.splice(i, 1);
    p.icon.destroy();
    c.holding = p.def;
    c.refresh();
    if (c.isPlayer) {
      this.log(`Hai raccolto: ${p.def.icon} ${p.def.name}`);
      this.refreshActions();
    } else if (p.def.special) this.log(`${c.short} ha preso la ${p.def.name}! 😨`);
  }

  respawnLater(def: J.PropDef) {
    if (def.special) return;
    this.time.delayedCall(rand(7000, 12000), () => {
      if (!this.over) this.spawnProp(def);
    });
  }

  // ------------------------------------------------------------ input

  onPointer(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) {
    if (this.over) return;
    if (over.some((o) => o.getData && o.getData('ui'))) return;
    const hit = over
      .map((o) => (o.getData ? (o.getData('contestant') as Contestant | undefined) : undefined))
      .find((c) => c && c.alive && !c.isPlayer && !c.hidden);
    if (hit) {
      this.select(hit);
      if (manhattan(this.player.pos, hit.pos) > REACH && !this.player.laughing) {
        this.approach(this.player, hit, () => this.refreshActions(), 170);
      }
      return;
    }
    if (!this.player.alive || this.player.laughing) return;
    const t = fromScreen(pointer.worldX, pointer.worldY);
    if (!inGrid(t.tx, t.ty)) return;
    const goal: Pt | null = this.isFree(t.tx, t.ty, this.player) ? t : this.freeNear(t, this.player, 1);
    if (!goal) return;
    const path = this.grid.path(this.player.pos, goal);
    if (!path) return;
    this.player.walk(path, 170, () => {
      this.tryPickup(this.player);
      this.refreshActions();
    });
    this.tapMarker(goal);
  }

  tapMarker(p: Pt) {
    const s = toScreen(p.tx, p.ty);
    const e = this.add.ellipse(s.x, s.y, 40, 16).setStrokeStyle(2, 0x00e5ff).setDepth(s.y - 1);
    this.tweens.add({ targets: e, scale: 1.5, alpha: 0, duration: 450, onComplete: () => e.destroy() });
  }

  select(c: Contestant | null) {
    if (this.selected && this.selected !== c) this.selected.ring.setVisible(false);
    this.selected = c;
    if (c) c.ring.setVisible(true);
    this.refreshInfo();
    this.refreshActions();
  }

  // ------------------------------------------------------------ movement

  approach(c: Contestant, target: Contestant, onArrive: () => void, stepMs = 230) {
    if (manhattan(c.pos, target.pos) <= REACH) {
      c.stop();
      onArrive();
      return;
    }
    const spot = this.freeNear(target.pos, c);
    const path = spot ? this.grid.path(c.pos, spot) : null;
    if (!path) {
      onArrive();
      return;
    }
    c.walk(path, stepMs, onArrive);
  }

  // ------------------------------------------------------------ comedy core

  performGag(actor: Contestant, target: Contestant, gag: Gag) {
    actor.busy = true;
    actor.face(target);
    gag.fresh = this.gen.freshness(gag);
    this.gen.record(gag);
    const dur = clamp(1500 + gag.text.length * 36, 2200, 5200);
    actor.say(gag.text, dur);
    const hitAt = Math.min(dur * 0.55, 1900);
    this.time.delayedCall(hitAt, () => {
      if (this.over || !actor.alive) return;
      this.hit(target, gag, actor, 1, false);
      for (const o of this.alive()) {
        if (o === actor || o === target) continue;
        if (dist(o.pos, target.pos) <= 1.5) this.hit(o, gag, actor, 0.25, true);
      }
      if (target.def.temper === 'permaloso' && !target.isPlayer && (gag.style === 'cinico' || gag.style === 'romanesco')) {
        target.grudge = actor;
        target.cooldown = Math.min(target.cooldown, 1.2);
      }
    });
    this.time.delayedCall(dur, () => {
      actor.busy = false;
    });
  }

  affinity(c: Contestant, style: Style) {
    if (c.def.weakTo === style) return 1.8;
    if (c.def.strongVs === style) return 0.5;
    return 1;
  }

  hit(c: Contestant, gag: Gag, actor: Contestant, mult: number, bystander: boolean) {
    if (!c.alive || c.hidden || c.laughing) return;
    const aff = this.affinity(c, gag.style);
    const power = gag.power * aff * (gag.fresh ?? 1) * c.temper.gain * actor.temper.power * mult * rand(0.85, 1.15);

    if (c.isPlayer) {
      if (bystander) {
        this.applyLaugh(c, power, gag, actor);
        return;
      }
      if (this.resist.active) {
        this.applyLaugh(c, power * 0.7, gag, actor);
        return;
      }
      this.resist.start(c.meter / 100, (r) => {
        this.floatText(c, r.label, r.factor < 0.5 ? '#80ed99' : r.factor < 1 ? '#ffd166' : '#ef476f');
        this.applyLaugh(c, power * r.factor, gag, actor);
      });
      return;
    }

    if (!bystander) {
      if (aff > 1) {
        c.weakKnown = true;
        this.floatText(c, '😂 punto debole!', '#ffd166', -18);
      } else if (aff < 1) {
        c.strongKnown = true;
        this.floatText(c, '😐 non mi tocca', '#8d99ae', -18);
      } else if ((gag.fresh ?? 1) < 0.5) {
        this.floatText(c, '🥱 già sentita', '#8d99ae', -18);
      }
      if (gag.tormentone) this.floatText(c, '🔁 tormentone!', '#ff70a6', -34);
      if (c === this.selected) this.refreshInfo();
    }
    this.applyLaugh(c, power, gag, actor);
  }

  applyLaugh(c: Contestant, amt: number, gag?: Gag, actor?: Contestant) {
    if (!c.alive || c.laughing || c.hidden) return;
    c.meter += amt;
    if (amt >= 1) this.floatText(c, `+${Math.round(amt)}`, '#ef476f');
    c.refresh();
    if (c.meter >= 100) this.laughOut(c, actor, gag);
  }

  laughOut(c: Contestant, actor?: Contestant, gag?: Gag) {
    c.laughing = true;
    c.stop();
    c.meter = 100;
    c.setMood('laugh');
    c.tellIcon.setText('');
    c.say(pick(J.LAUGHS), 1600, 0xffe066);
    this.tweens.add({ targets: c.sprite, angle: { from: -8, to: 8 }, yoyo: true, repeat: 6, duration: 90, onComplete: () => c.sprite.setAngle(0) });
    this.cameras.main.shake(180, 0.004);
    c.warnings++;
    c.drawBar();
    if (actor && actor !== c) {
      actor.laughsCaused++;
      if (gag) this.gen.addTormentone(actor.def.id, gag);
    }
    const elim = c.warnings >= 2;
    const by = actor && actor !== c && actor.alive ? ` (colpa di ${actor.isPlayer ? 'te' : actor.short})` : '';
    if (c.isPlayer) {
      this.showBanner(elim ? 'HAI RISO DI NUOVO. SEI FUORI!' : 'HAI RISO! Ammonizione', '#ef476f');
      this.log(elim ? `💥 Hai riso di nuovo${by}. Eliminato!` : `🟨 Hai riso${by}! Ammonizione.`);
    } else {
      this.log(elim ? `💥 ${c.short} ride di nuovo${by}: ELIMINATO!` : `🟨 ${c.short} ha riso${by}. Ammonizione.`);
      if (actor?.isPlayer) this.showBanner(elim ? `Hai eliminato ${c.short}!` : `${c.short} ha ceduto!`, '#80ed99');
    }
    // la risata è contagiosa
    this.time.delayedCall(500, () => {
      for (const o of this.alive()) {
        if (o === c || dist(o.pos, c.pos) > 1.5) continue;
        this.applyLaugh(o, 5 * o.temper.gain, undefined, c);
      }
    });
    this.time.delayedCall(1700, () => {
      if (this.over) return;
      c.laughing = false;
      c.setMood('flat');
      if (elim) this.eliminate(c);
      else {
        c.meter = 15;
        c.busy = false;
        c.refresh();
      }
    });
  }

  eliminate(c: Contestant) {
    c.alive = false;
    c.busy = true;
    c.ring.setVisible(false);
    this.eliminated.push(c);
    if (this.selected === c) this.select(null);
    if (c.holding) {
      if (!c.holding.special) this.respawnLater(c.holding);
      c.holding = null;
    }
    c.label.setColor('#888888');
    const path = this.grid.path(c.pos, DOOR) ?? [];
    c.walk(path, 200, () => {
      this.tweens.add({ targets: c.container, alpha: 0, duration: 400, onComplete: () => c.destroy() });
    });
    this.refreshActions();
    const left = this.alive(true);
    if (c.isPlayer) this.time.delayedCall(2200, () => this.endGame());
    else if (left.length <= 1) this.time.delayedCall(1800, () => this.endGame());
  }

  // ------------------------------------------------------------ AI

  aiTick(c: Contestant, dt: number) {
    if (c.busy || c.moving || c.laughing || c.hidden) return;
    c.cooldown -= dt * this.aggression();
    c.wander -= dt;
    if (c.cooldown <= 0) {
      // meno concorrenti restano, più la stanza si scalda
      c.cooldown = (rand(10, 17) / c.temper.rate) * Math.sqrt(this.alive(true).length / 12);
      this.aiAttack(c);
      return;
    }
    if (c.wander <= 0) {
      c.wander = rand(3, 7);
      const special = this.props.find((p) => p.def.special);
      if (!c.holding && special && chance(0.6)) {
        this.aiGoTo(c, special);
        return;
      }
      if (!c.holding && this.props.length && chance(0.3)) {
        const near = this.props.slice().sort((a, b) => dist(a, c.pos) - dist(b, c.pos))[0];
        if (dist(near, c.pos) < 6) {
          this.aiGoTo(c, near);
          return;
        }
      }
      if (chance(0.55)) {
        const opts = this.allFree(c).filter((p) => manhattan(p, c.pos) <= 2 && manhattan(p, c.pos) > 0);
        if (opts.length) {
          const path = this.grid.path(c.pos, pick(opts));
          if (path) c.walk(path, 260);
        }
      }
    }
  }

  aiGoTo(c: Contestant, p: Pt) {
    if (!this.isFree(p.tx, p.ty, c)) return;
    const path = this.grid.path(c.pos, p);
    if (path) c.walk(path, 240, () => this.tryPickup(c));
  }

  aiAttack(c: Contestant) {
    const others = this.alive().filter((o) => o !== c);
    if (!others.length) return;
    let target: Contestant | undefined;
    if (c.grudge && c.grudge.alive && !c.grudge.hidden && !(c.grudge.isPlayer && this.resist.active)) {
      target = c.grudge;
      c.grudge = null;
    } else {
      target = weightedPick(others, (o) => {
        if (o.laughing) return 0;
        if (o.isPlayer && this.resist.active) return 0;
        let w = 1 + o.meter / 40;
        if (o.def.weakTo === c.def.style) w += 1.2;
        if (o.isPlayer) w *= 1.25;
        return w / (1 + dist(o.pos, c.pos) * 0.15);
      });
    }
    if (!target) return;
    const t = target;
    c.busy = true;
    this.approach(c, t, () => {
      if (this.over || !c.alive || c.laughing) return;
      if (!t.alive || t.hidden || (t.isPlayer && this.resist.active)) {
        c.busy = false;
        c.cooldown = 1.5;
        return;
      }
      this.performGag(c, t, this.aiChooseGag(c, t));
    });
  }

  aiChooseGag(c: Contestant, t: Contestant): Gag {
    if (this.gen.hasTormentone(c.def.id) && chance(0.5)) {
      const g = this.gen.tryTormentone(c.who, t.who);
      if (g) return g;
    }
    if (c.holding && chance(c.holding.special ? 1 : 0.7)) {
      const p = c.holding;
      c.holding = null;
      c.refresh();
      this.respawnLater(p);
      return this.gen.oggetto(p, c.who, t.who);
    }
    const r = Math.random();
    if (r < 0.62) return this.gen.battuta(c.def.style, c.who, t.who);
    if (r < 0.74) return this.gen.battuta(pick(STYLES), c.who, t.who);
    if (r < 0.88) return this.gen.faccia(c.who, t.who);
    return this.gen.imitazione(c.who, t.who);
  }

  // ------------------------------------------------------------ player actions

  canAct() {
    const t = this.selected;
    return (
      !!t &&
      t.alive &&
      !t.hidden &&
      this.player.alive &&
      !this.player.laughing &&
      !this.player.busy &&
      this.playerCd <= 0 &&
      manhattan(this.player.pos, t.pos) <= REACH
    );
  }

  playerAct(id: ActionId) {
    if (!this.canAct()) return;
    const t = this.selected!;
    const me = this.player;
    let gag: Gag | null = null;
    if (id === 's0' || id === 's1' || id === 's2') {
      const i = Number(id[1]);
      const style = this.offered[i];
      gag = this.gen.battuta(style, me.who, t.who);
      const pool = PLAYER_STYLES.filter((s) => !this.offered.includes(s));
      this.offered[i] = pick(pool);
    } else if (id === 'faccia') gag = this.gen.faccia(me.who, t.who);
    else if (id === 'imitazione') gag = this.gen.imitazione(me.who, t.who);
    else if (id === 'oggetto' && me.holding) {
      const p = me.holding;
      me.holding = null;
      me.refresh();
      this.respawnLater(p);
      gag = this.gen.oggetto(p, me.who, t.who);
    } else if (id === 'tormentone') gag = this.gen.tryTormentone(me.who, t.who);
    if (!gag) return;
    me.stop();
    this.performGag(me, t, gag);
    this.playerCd = 2.2;
    this.refreshActions();
  }

  // ------------------------------------------------------------ scripted scenes

  runScene() {
    const free = this.alive().filter((c) => !c.isPlayer && !c.busy && !c.moving && !c.laughing);
    if (free.length < 2) return;
    const sc = this.leastUsedScene();
    const A = weightedPick(free, (c) => (c.def.style === sc.style ? 4 : 1))!;
    const B = free.filter((c) => c !== A).sort((a, b) => dist(a.pos, A.pos) - dist(b.pos, A.pos))[0];
    A.busy = true;
    B.busy = true;
    this.sceneUse.set(sc.title, (this.sceneUse.get(sc.title) ?? 0) + 1);
    this.log(`🎭 Scena: "${sc.title}" con ${A.short} e ${B.short}`);
    const abort = () => {
      A.busy = A.laughing ? A.busy : false;
      B.busy = B.laughing ? B.busy : false;
    };
    this.approach(B, A, () => {
      B.face(A);
      A.face(B);
      let i = 0;
      const next = () => {
        if (this.over) return;
        if (!A.alive || !B.alive || A.laughing || B.laughing) return abort();
        const line = sc.lines[i];
        const who = line.who === 'A' ? A : B;
        const text = line.text.replace(/\{A\}/g, A.short).replace(/\{B\}/g, B.short);
        const dur = clamp(1300 + text.length * 34, 1800, 4200);
        who.say(text, dur);
        i++;
        if (i < sc.lines.length) {
          this.time.delayedCall(dur * 0.85 + 150, next);
          return;
        }
        // battuta finale: colpisce tutti quelli vicini
        this.time.delayedCall(Math.min(1600, dur * 0.6), () => {
          if (this.over) return;
          const gag = this.gen.custom(text, `sc:${sc.title}`, sc.style, 'scena', A.who, null);
          gag.fresh = this.gen.freshness(gag);
          this.gen.record(gag);
          for (const o of this.alive()) {
            if (o === A) continue;
            if (dist(o.pos, A.pos) <= 3.2) this.hit(o, gag, A, o === B ? 0.8 : 1, false);
          }
        });
        this.time.delayedCall(dur, abort);
      };
      next();
    });
  }

  leastUsedScene() {
    const min = Math.min(...J.SCENES.map((s) => this.sceneUse.get(s.title) ?? 0));
    return pick(J.SCENES.filter((s) => (this.sceneUse.get(s.title) ?? 0) === min));
  }

  // ------------------------------------------------------------ regia

  regia() {
    const opts = ['ospite', 'blackout', 'scatola', 'travestimento'].filter((o) => o !== this.lastRegia);
    const ev = pick(opts);
    this.lastRegia = ev;
    if (ev === 'ospite') this.evGuest();
    else if (ev === 'blackout') this.evBlackout();
    else if (ev === 'scatola') this.evBox();
    else this.evCostume();
  }

  evGuest() {
    const g = pick(J.GUESTS);
    this.showBanner(`🎬 REGIA · Ospite a sorpresa!`, '#ffd166');
    this.log(`🚪 Entra ${g.name}!`);
    const def = generateCharacter(new Set());
    def.id = `guest-${this.guestN++}`;
    def.name = g.name;
    def.temper = 'esagerato';
    const guest = new Contestant(this, def, false, DOOR.tx, DOOR.ty);
    guest.label.setText(`⭐ ${g.name}`).setColor('#ffd166');
    guest.customShort = g.name;
    guest.container.setAlpha(0);
    this.tweens.add({ targets: guest.container, alpha: 1, duration: 300 });
    const center = { tx: 6, ty: 4 };
    let spot: Pt = center;
    if (!this.isFree(center.tx, center.ty)) spot = this.freeNear(center, guest, 3) ?? center;
    const path = this.grid.path(guest.pos, spot) ?? [];
    guest.walk(path, 200, () => {
      const dur = clamp(1500 + g.line.length * 36, 2600, 5200);
      guest.say(g.line, dur, 0xfff3c4);
      this.time.delayedCall(Math.min(1900, dur * 0.55), () => {
        if (this.over) return;
        const gag = this.gen.custom(g.line, `guest:${g.name}`, g.style, 'evento', guest.who, null);
        gag.fresh = this.gen.freshness(gag);
        this.gen.record(gag);
        for (const o of this.alive()) if (dist(o.pos, guest.pos) <= 4.5) this.hit(o, gag, guest, 1, false);
      });
      this.time.delayedCall(dur + 300, () => {
        const back = this.grid.path(guest.pos, DOOR) ?? [];
        guest.walk(back, 200, () => {
          this.tweens.add({ targets: guest.container, alpha: 0, duration: 300, onComplete: () => guest.destroy() });
        });
      });
    });
  }

  evBlackout() {
    this.showBanner('🎬 REGIA · Blackout!', '#56cfe1');
    this.log('💡 Si spengono le luci...');
    this.tweens.add({ targets: this.dark, alpha: 0.9, duration: 250 });
    const noises = shuffle(J.BLACKOUT_NOISES).slice(0, 3);
    noises.forEach((n, i) => {
      this.time.delayedCall(500 + i * 900, () => {
        const t = this.add
          .text(rand(200, 760), rand(200, 460), n, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'italic' })
          .setOrigin(0.5)
          .setDepth(15001)
          .setResolution(2);
        this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 400, onComplete: () => t.destroy() });
      });
    });
    this.time.delayedCall(3600, () => {
      this.tweens.add({ targets: this.dark, alpha: 0, duration: 300 });
      if (this.over) return;
      const gag = this.gen.custom('*al buio succede di tutto*', 'blackout', 'demenziale', 'evento', { id: 'regia', short: 'Regia' }, null, 14);
      gag.fresh = 1;
      const ra = this.regiaActor();
      for (const o of this.alive()) {
        if (o.isPlayer) this.hit(o, gag, ra, 1, false);
        else this.applyLaugh(o, rand(6, 14) * o.temper.gain);
      }
    });
  }

  /** Un "attore" neutro per gli effetti della regia. */
  regiaActor(): Contestant {
    return {
      temper: { gain: 1, decay: 1, rate: 1, power: 1, label: '', desc: '' },
      def: { id: 'regia' },
      isPlayer: false,
      alive: false,
      laughsCaused: 0,
    } as unknown as Contestant;
  }

  evBox() {
    this.showBanner('🎬 REGIA · Scatola misteriosa!', '#ff70a6');
    this.log('🎁 È comparsa una scatola misteriosa in mezzo alla stanza...');
    const spot = this.isFree(6, 5) ? { tx: 6, ty: 5 } : pick(this.allFree());
    this.spawnProp(J.MYSTERY_BOX, spot);
  }

  evCostume() {
    const cands = this.alive().filter((c) => !c.isPlayer && !c.busy && !c.moving && !c.laughing);
    if (!cands.length) return this.evBox();
    const c = pick(cands);
    const cost = pick(J.COSTUMES);
    c.busy = true;
    this.showBanner('🎬 REGIA · Travestimento!', '#b388eb');
    this.log(`🚪 ${c.short} esce dalla stanza... cosa starà tramando?`);
    const path = this.grid.path(c.pos, DOOR) ?? [];
    c.walk(path, 200, () => {
      c.hidden = true;
      this.tweens.add({ targets: c.container, alpha: 0, duration: 250 });
      this.time.delayedCall(3500, () => {
        if (this.over || !c.alive) return;
        c.hidden = false;
        c.sprite.setTint(0xffd6f5);
        this.tweens.add({ targets: c.container, alpha: 1, duration: 250 });
        const goal = this.freeNear({ tx: 6, ty: 6 }, c, 3);
        const p2 = goal ? this.grid.path(c.pos, goal) ?? [] : [];
        c.walk(p2, 200, () => {
          const text = `*${c.short} rientra vestito da ${cost.what}*: ${cost.line}`;
          const dur = clamp(1500 + text.length * 34, 2600, 5200);
          c.say(text, dur);
          this.time.delayedCall(Math.min(1900, dur * 0.55), () => {
            if (this.over || !c.alive) return;
            const gag = this.gen.custom(text, `cost:${cost.what}`, 'imitatore', 'evento', c.who, null, 30);
            gag.fresh = this.gen.freshness(gag);
            this.gen.record(gag);
            for (const o of this.alive()) if (o !== c && dist(o.pos, c.pos) <= 3.5) this.hit(o, gag, c, 1, false);
          });
          this.time.delayedCall(dur, () => {
            c.busy = false;
            c.sprite.clearTint();
          });
        });
      });
    });
  }

  // ------------------------------------------------------------ HUD

  buildHud() {
    const D = 20000;
    // pannello giocatore
    this.add.rectangle(10, 8, 250, 54, 0x000000, 0.55).setOrigin(0).setDepth(D).setStrokeStyle(1, 0x00b4d8);
    this.hudName = this.add
      .text(20, 14, '', { fontFamily: FONT, fontSize: '13px', color: '#7ff6ff', fontStyle: 'bold' })
      .setDepth(D + 1)
      .setResolution(2);
    this.hudBar = this.add.graphics().setDepth(D + 1);

    // log
    this.add.rectangle(10, 68, 330, 70, 0x000000, 0.4).setOrigin(0).setDepth(D);
    this.logText = this.add
      .text(18, 73, '', { fontFamily: FONT, fontSize: '11px', color: '#e8e8e8', lineSpacing: 2, wordWrap: { width: 316 } })
      .setDepth(D + 1)
      .setResolution(2);

    // in gara / tempo / rec
    this.add.rectangle(950, 8, 150, 54, 0x000000, 0.55).setOrigin(1, 0).setDepth(D);
    this.hudCount = this.add
      .text(940, 14, '', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(1, 0)
      .setDepth(D + 1)
      .setResolution(2);
    this.hudTime = this.add
      .text(940, 36, '', { fontFamily: FONT, fontSize: '12px', color: '#cccccc' })
      .setOrigin(1, 0)
      .setDepth(D + 1)
      .setResolution(2);
    const rec = this.add
      .text(812, 36, '● REC', { fontFamily: FONT, fontSize: '12px', color: '#ef476f', fontStyle: 'bold' })
      .setDepth(D + 1)
      .setResolution(2);
    this.tweens.add({ targets: rec, alpha: 0.2, yoyo: true, repeat: -1, duration: 700 });

    // scheda del concorrente selezionato
    this.infoBg = this.add.rectangle(0, 0, 190, 150, 0x000000, 0.62).setOrigin(0).setStrokeStyle(1, 0xffd166);
    this.infoBg.setInteractive().setData('ui', true);
    this.infoTitle = this.add
      .text(10, 8, '', { fontFamily: FONT, fontSize: '13px', color: '#ffd166', fontStyle: 'bold', wordWrap: { width: 172 } })
      .setResolution(2);
    this.infoText = this.add
      .text(10, 28, '', { fontFamily: FONT, fontSize: '11px', color: '#ffffff', lineSpacing: 3, wordWrap: { width: 172 } })
      .setResolution(2);
    this.info = this.add.container(760, 70, [this.infoBg, this.infoTitle, this.infoText]).setDepth(D).setVisible(false);

    // barra azioni
    this.hint = this.add
      .text(480, 560, '', { fontFamily: FONT, fontSize: '12px', color: '#dddddd' })
      .setOrigin(0.5)
      .setDepth(D)
      .setResolution(2);
    const ids: ActionId[] = ['s0', 's1', 's2', 'faccia', 'imitazione', 'oggetto', 'tormentone'];
    for (const id of ids) this.buttons.set(id, this.makeButton(() => this.playerAct(id)));

    // banner e buio
    this.banner = this.add
      .text(480, 150, '', {
        fontFamily: 'Arial Black, Arial, sans-serif',
        fontSize: '26px',
        color: '#ffd166',
        stroke: '#000000',
        strokeThickness: 6,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(26000)
      .setAlpha(0)
      .setResolution(2);
    this.dark = this.add.rectangle(0, 0, 960, 640, 0x000000).setOrigin(0).setDepth(15000).setAlpha(0);

    this.refreshActions();
  }

  makeButton(action: () => void): Btn {
    const bg = this.add.rectangle(0, 0, 118, 46, 0x2b2238).setStrokeStyle(2, 0xffffff, 0.7);
    bg.setInteractive({ useHandCursor: true }).setData('ui', true);
    const txt = this.add
      .text(0, -6, '', { fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: 'bold', align: 'center' })
      .setOrigin(0.5)
      .setResolution(2);
    const sub = this.add
      .text(0, 12, '', { fontFamily: FONT, fontSize: '10px', color: '#dddddd', align: 'center' })
      .setOrigin(0.5)
      .setResolution(2);
    const cont = this.add.container(0, 602, [bg, txt, sub]).setDepth(20000);
    bg.on('pointerdown', () => {
      this.tweens.add({ targets: cont, scale: 0.92, yoyo: true, duration: 70 });
      action();
    });
    return { cont, bg, txt, sub, action };
  }

  refreshActions() {
    if (!this.buttons.size) return;
    const me = this.player;
    const spec: { id: ActionId; label: string; sub: string; color: number; show: boolean }[] = [
      ...this.offered.map((s, i) => ({ id: `s${i}` as ActionId, label: STYLE_LABEL[s], sub: 'battuta', color: STYLE_COLOR[s], show: true })),
      { id: 'faccia', label: '😜 Faccia', sub: 'smorfia', color: 0xef6f6c, show: true },
      { id: 'imitazione', label: '🎭 Imitazione', sub: 'imitatore', color: 0xb388eb, show: true },
      { id: 'oggetto', label: me.holding ? `${me.holding.icon} ${me.holding.name}` : '', sub: 'usa oggetto', color: 0xffd166, show: !!me.holding },
      { id: 'tormentone', label: '🔁 Tormentone', sub: 'riprendila!', color: 0xff70a6, show: this.gen.hasTormentone(me.def.id) },
    ];
    const vis = spec.filter((s) => s.show);
    const W = 118;
    const gap = 8;
    const total = vis.length * W + (vis.length - 1) * gap;
    const enabled = this.canAct();
    for (const s of spec) {
      const b = this.buttons.get(s.id)!;
      b.cont.setVisible(s.show);
      if (!s.show) continue;
      const i = vis.indexOf(s);
      b.cont.x = 480 - total / 2 + W / 2 + i * (W + gap);
      b.txt.setText(s.label);
      b.sub.setText(s.sub);
      b.bg.setFillStyle(enabled ? Phaser.Display.Color.ValueToColor(s.color).darken(45).color : 0x2b2238, enabled ? 1 : 0.8);
      b.bg.setStrokeStyle(2, s.color, enabled ? 1 : 0.35);
      b.cont.setAlpha(enabled ? 1 : 0.5);
    }
    const t = this.selected;
    let h = 'Tocca il pavimento per muoverti · Tocca un concorrente per provare a farlo ridere';
    if (!me.alive) h = 'Sei fuori...';
    else if (me.laughing) h = 'Stai ridendo! 😂';
    else if (t && t.alive) {
      if (manhattan(me.pos, t.pos) > REACH) h = `Avvicinati a ${t.short}...`;
      else if (this.playerCd > 0 || me.busy) h = 'Riprendi fiato...';
      else h = `Come provi a far ridere ${t.short}?`;
    }
    this.hint.setText(h);
  }

  refreshInfo() {
    const c = this.selected;
    if (!c || !c.alive) {
      this.info.setVisible(false);
      return;
    }
    this.info.setVisible(true);
    this.infoTitle.setText(`${c.def.name}\n${c.def.nick}`);
    const lines = [
      `Stile: ${STYLE_LABEL[c.def.style]}`,
      `Carattere: ${c.temper.label} (${c.temper.desc})`,
      `Tic: ${c.def.tic}`,
      `Punto debole: ${c.weakKnown && c.def.weakTo ? STYLE_LABEL[c.def.weakTo] : '???'}`,
      `Immune a: ${c.strongKnown && c.def.strongVs ? STYLE_LABEL[c.def.strongVs] : '???'}`,
      `Risata: ${Math.round(c.meter)}%   Ammonizioni: ${c.warnings}`,
    ];
    if (c.meter > 72) lines.push(`⚠️ ${c.def.tell}!`);
    this.infoTitle.setY(8);
    this.infoText.setY(8 + this.infoTitle.height + 4);
    this.infoText.setText(lines.join('\n'));
    this.infoBg.setSize(190, this.infoText.y + this.infoText.height + 10);
    this.infoBg.setStrokeStyle(1, STYLE_COLOR[c.def.style]);
  }

  drawHud() {
    const me = this.player;
    this.hudName.setText(`${me.def.name} — trattieni le risate`);
    const g = this.hudBar;
    g.clear();
    const v = clamp(me.meter / 100, 0, 1);
    g.fillStyle(0x222222);
    g.fillRoundedRect(20, 36, 170, 14, 4);
    g.fillStyle(v < 0.5 ? 0x80ed99 : v < 0.8 ? 0xffd166 : 0xef476f);
    g.fillRoundedRect(20, 36, Math.max(4, 170 * v), 14, 4);
    for (let i = 0; i < 2; i++) {
      g.fillStyle(i < me.warnings ? 0xffd60a : 0x444444);
      g.fillRoundedRect(200 + i * 16, 35, 11, 16, 2);
    }
    const n = this.alive(true).length;
    this.hudCount.setText(`In gara: ${n}`);
    const m = Math.floor(this.elapsed / 60);
    const s = Math.floor(this.elapsed % 60);
    this.hudTime.setText(`${m}:${s.toString().padStart(2, '0')}`);
  }

  log(msg: string) {
    this.logBuf.push(msg);
    if (this.logBuf.length > 4) this.logBuf.shift();
    this.logText?.setText(this.logBuf.join('\n'));
  }

  showBanner(text: string, color: string) {
    this.banner.setText(text).setColor(color).setAlpha(0).setScale(0.7);
    this.tweens.killTweensOf(this.banner);
    this.tweens.add({ targets: this.banner, alpha: 1, scale: 1, duration: 200, ease: 'Back.Out' });
    this.tweens.add({ targets: this.banner, alpha: 0, delay: 1800, duration: 400 });
  }

  floatText(c: Contestant, text: string, color: string, dy = 0) {
    const x = c.container.x + rand(-10, 10);
    const y = c.container.y - c.sprite.displayHeight - 30 + dy;
    const t = this.add
      .text(x, y, text, { fontFamily: FONT, fontSize: '13px', color, fontStyle: 'bold', stroke: '#000000', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(25000)
      .setResolution(2);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, duration: 1100, ease: 'Cubic.Out', onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------ loop

  update(_time: number, delta: number) {
    if (this.over) return;
    const dt = Math.min(0.1, delta / 1000);
    this.elapsed += dt;
    this.gen.now = this.elapsed;
    this.resist.update(dt);
    this.playerCd = Math.max(0, this.playerCd - dt);

    for (const c of this.alive(true)) {
      if (!c.laughing) c.meter = Math.max(0, c.meter - 1.1 * c.temper.decay * dt);
      c.sprite.x = c.meter > 72 && !c.laughing ? rand(-1.2, 1.2) : 0;
      if (!c.isPlayer) this.aiTick(c, dt);
    }
    this.uiTick -= dt;
    if (this.uiTick <= 0) {
      this.uiTick = 0.2;
      for (const c of this.alive(true)) c.refresh();
      this.refreshActions();
      this.refreshInfo();
    }
    this.drawHud();

    this.nextScene -= dt;
    if (this.nextScene <= 0) {
      this.nextScene = rand(24, 36);
      this.runScene();
    }
    this.nextRegia -= dt;
    if (this.nextRegia <= 0) {
      this.nextRegia = rand(40, 55);
      this.regia();
    }
  }

  endGame() {
    if (this.over) return;
    this.over = true;
    const alive = this.alive(true);
    const order = [...alive.sort((a, b) => a.meter - b.meter), ...this.eliminated.slice().reverse()];
    const rows: RankRow[] = order.map((c) => ({
      name: c.def.name,
      nick: c.def.nick,
      isPlayer: c.isPlayer,
      laughs: c.laughsCaused,
      warnings: c.warnings,
    }));
    const playerWon = this.player.alive && alive.length === 1;
    const pos = order.indexOf(this.player) + 1;
    this.time.delayedCall(300, () => this.scene.start('end', { rows, playerWon, pos, time: this.elapsed, survivors: alive.length }));
  }
}

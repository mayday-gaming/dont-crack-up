import Phaser from 'phaser';
import { audio } from '../audio/audio';
import {
  type CharacterDef,
  generateCharacter,
  freshIconic,
  ICONIC,
  type Look,
  playerDef,
  resetNicks,
  SPECIES_PITCH,
  type Style,
  STYLE_COLOR,
  STYLES,
} from '../data/characters';
import * as J from '../data/jokes';
import { Contestant } from '../entities/Contestant';
import { DIFFICULTIES, type Difficulty } from '../difficulty';
import { DPR, FONT, VIEW, ZOOM } from '../layout';
import { makeIcons, propKey } from '../render/icons';
import { buildRoom, type RoomInfo, type Seat, type Thing } from '../render/room';
import { COSTUMES } from '../render/charTexture';
import { type Gag, GagGen } from '../systems/gagGen';
import { areaOf, DOOR, dist, GH, Grid, GW, inGrid, manhattan, type Pt, toScreen } from '../systems/iso';
import type { ActionId, UiEvent } from '../ui/events';
import { ACT_NAME } from '../ui/Perform';
import { chance, clamp, pick, rand, shuffle, weightedPick } from '../util';
import type { UIScene } from './UIScene';

interface FloorProp {
  def: J.PropDef;
  tx: number;
  ty: number;
  icon: Phaser.GameObjects.Image;
}

export interface RankRow {
  name: string;
  nick: string;
  isPlayer: boolean;
  laughs: number;
  warnings: number;
  look: Look;
  out: boolean;
}

export interface EndData {
  rows: RankRow[];
  hasWinner: boolean;
  byPoints: boolean;
  playerWon: boolean;
  pos: number;
  time: number;
  guest: boolean;
}

interface HostCall {
  c: Contestant;
  elim: boolean;
  by?: Contestant;
}

const REACH = 2;
const MAX_AI_GAGS = 3; // gag contemporanee dei concorrenti
const GUEST_TIME = 60; // secondi di rientro come ospite
const PLAYER_STYLES = STYLES.filter((s) => s !== 'imitatore');

const HOSTS = [
  { name: 'Mister Ciak', look: { species: 'robot' as const, color: 0xe9c46a, color2: 0xef476f, accessory: 2, height: 1.05 } },
  { name: 'Madame Regia', look: { species: 'gufo' as const, color: 0x6a4c93, color2: 0xffd6f5, accessory: 4, height: 1.05 } },
];

export class GameScene extends Phaser.Scene {
  grid!: Grid;
  cast: Contestant[] = [];
  player!: Contestant;
  gen!: GagGen;
  props: FloorProp[] = [];
  selected: Contestant | null = null;
  playerCd = 0;
  playerPending = false;
  elapsed = 0;
  over = false;
  eliminated: Contestant[] = [];
  nextRegia = 0;
  nextScene = 0;
  lastRegia = '';
  offered: Style[] = [];
  sceneUse = new Map<string, number>();
  guestN = 0;
  aiGags = 0;
  uiEvents: UiEvent[] = [];
  ui!: UIScene;
  dark!: Phaser.GameObjects.Rectangle;
  uiTick = 0;
  // conduttori
  hostQueue: HostCall[] = [];
  hostBusy = false;
  frozen = false;
  hostN = 0;
  frozenFor = 0;
  comboTarget: Contestant | null = null;
  comboN = 0;
  comboT = -99;
  heartT = 0;
  lastChanceAt = 0;
  diff: Difficulty = DIFFICULTIES[1];
  nextPressure = 0;
  pendingT = 0;
  crowning = false;
  spectating = false;
  speed = 1;
  private specT = 0;
  /** joystick virtuale: trascina il dito sulla stanza */
  joy = { active: false, x0: 0, y0: 0, x: 0, y: 0 };
  private down: { id: number; x: number; y: number; over: Phaser.GameObjects.GameObject[] } | null = null;
  private keys?: Record<string, Phaser.Input.Keyboard.Key>;
  room!: RoomInfo;
  thingCd = new Map<string, number>();
  // rientro
  playerOut = false;
  reentryUsed = false;
  guestLeft = 0;

  constructor() {
    super('game');
  }

  create() {
    this.cast = [];
    this.props = [];
    this.gen = new GagGen();
    this.selected = null;
    this.playerCd = 0;
    this.playerPending = false;
    this.elapsed = 0;
    this.over = false;
    this.eliminated = [];
    this.nextRegia = rand(45, 55);
    this.nextScene = rand(25, 32);
    this.lastRegia = '';
    this.sceneUse = new Map();
    this.aiGags = 0;
    this.uiEvents = [];
    this.hostQueue = [];
    this.hostBusy = false;
    this.frozen = false;
    this.playerOut = false;
    this.reentryUsed = false;
    this.guestLeft = 0;
    this.offered = shuffle(PLAYER_STYLES).slice(0, 3);

    makeIcons(this);
    this.grid = new Grid();
    this.room = buildRoom(this, this.grid);
    this.thingCd = new Map();
    this.comboTarget = null;
    this.comboN = 0;
    this.comboT = -99;
    this.lastChanceAt = 0;
    this.crowning = false;
    this.spectating = false;
    this.speed = 1;
    this.specT = 0;
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;
    this.diff = DIFFICULTIES[(this.registry.get('difficulty') as number) ?? 1] ?? DIFFICULTIES[1];
    this.nextPressure = this.diff.grace + rand(2, 5);

    // --- cast, sparso nelle tre aree
    const name = ((this.registry.get('playerName') as string) || 'Novellino').slice(0, 14);
    resetNicks();
    const used = new Set<string>([name, ...ICONIC.map((c) => c.name.split(' ')[0])]);
    const defs: CharacterDef[] = [...freshIconic(), ...Array.from({ length: 7 }, () => generateCharacter(used))];
    this.player = new Contestant(this, playerDef(name, this.registry.get('playerLook') as Look | undefined, this.diff.weakCount), true, 4, 8);
    this.cast.push(this.player);
    const spots = shuffle(this.allFree()).filter((p) => manhattan(p, this.player.pos) > 1);
    // almeno 3 concorrenti vicino a te, gli altri ovunque
    const near = spots.filter((p) => p.tx <= 7);
    const far = spots.filter((p) => p.tx > 7);
    const chosen = [...near.slice(0, 3), ...shuffle([...far, ...near.slice(3)])];
    defs.forEach((d, i) => {
      const s = chosen[i];
      this.cast.push(new Contestant(this, d, false, s.tx, s.ty));
    });
    for (const c of this.cast) {
      c.cooldown = rand(4, 12);
      c.wander = rand(1, 4);
    }

    for (const p of shuffle(J.PROPS).slice(0, 9)) this.spawnProp(p);

    // --- camera: la stanza sta nella finestra centrale e segue il giocatore
    const cam = this.cameras.main;
    cam.setViewport(VIEW.x * DPR, VIEW.y * DPR, VIEW.w * DPR, VIEW.h * DPR);
    cam.setZoom(ZOOM);
    cam.setBounds(90, 10, 1130, 720);
    cam.startFollow(this.player.container, true, 0.12, 0.12, 0, 40);
    cam.setBackgroundColor('#120e18');

    this.dark = this.add.rectangle(650, 360, 4000, 4000, 0x000000).setDepth(15000).setAlpha(0);

    this.joy = { active: false, x0: 0, y0: 0, x: 0, y: 0 };
    this.down = null;
    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys('UP,DOWN,LEFT,RIGHT,W,A,S,D,SHIFT', false) as Record<string, Phaser.Input.Keyboard.Key>;
    }
    this.scene.launch('ui');
    this.ui = this.scene.get('ui') as UIScene;
    this.events.once('shutdown', () => {
      this.scene.stop('ui');
      audio.stopSpeech();
    });

    this.ticker('Si comincia! Chi ride due volte è fuori.');
    this.feed('Regia', 'Benvenuto! Per ora nessuno ti attacca. Prova l\'armadio dei travestimenti qui dietro, siediti sul divano o fai ridere qualcuno!', 0xffd166, 2, 7000);
  }

  // ------------------------------------------------------------ ui bridge

  feed(who: string, text: string, color: number, prio: number, ms = 4500) {
    this.uiEvents.push({ type: 'feed', who, text, color, prio, ms });
  }
  ticker(text: string) {
    this.uiEvents.push({ type: 'ticker', text });
  }
  banner(text: string, color: string) {
    this.uiEvents.push({ type: 'banner', text, color });
  }

  // ------------------------------------------------------------ helpers

  /** I concorrenti in gara (l'ospite che rientra non conta). */
  alive(includeHidden = false) {
    return this.cast.filter((c) => c.alive && !c.isGuest && (includeHidden || !c.hidden));
  }

  where(c: Contestant) {
    return areaOf(c.tx).name;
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
    for (let x = 0; x < GW; x++) for (let y = 0; y < GH; y++) if (this.isFree(x, y, except)) out.push({ tx: x, ty: y });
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

  nearPlayer(c: Contestant, r = 3.5) {
    return dist(c.pos, this.player.pos) <= r;
  }

  pitchOf(c: Contestant) {
    const sp = c?.def?.look?.species;
    return sp ? (SPECIES_PITCH[sp] ?? 1) : 1;
  }

  /**
   * Come time.delayedCall, ma un errore in un callback non può più
   * rompere l'orologio di gioco (era la causa del blocco).
   */
  later(ms: number, fn: () => void) {
    return this.time.delayedCall(ms, () => {
      try {
        fn();
      } catch (e) {
        console.error('[dont-crack-up]', e);
      }
    });
  }

  // ------------------------------------------------------------ props

  spawnProp(def: J.PropDef, at?: Pt) {
    let spot = at;
    if (!spot) {
      const free = this.allFree().filter(
        (p) => !this.props.some((q) => q.tx === p.tx && q.ty === p.ty) && !(p.tx === DOOR.tx && p.ty === DOOR.ty),
      );
      if (!free.length) return;
      spot = pick(free);
    }
    const s = toScreen(spot.tx, spot.ty);
    const icon = this.add
      .image(s.x, s.y + 2, propKey(def.id))
      .setOrigin(0.5, 0.85)
      .setScale(def.special ? 0.62 : 0.46)
      .setDepth(s.y - 2);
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
      audio.pop();
      this.feed('Tu', `Hai raccolto: ${p.def.name}. Usalo col pulsante Oggetto!`, 0x00e5ff, 2, 3000);
    } else if (p.def.special) this.ticker(`${c.short} ha preso la scatola misteriosa!`);
  }

  respawnLater(def: J.PropDef) {
    if (def.special) return;
    this.later(rand(7000, 12000), () => {
      if (!this.over) this.spawnProp(def);
    });
  }

  // ------------------------------------------------------------ input

  // ------------------------------------------------------------ movimento

  onDown(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) {
    if (!this.inView(pointer) || this.over) return;
    this.down = { id: pointer.id, x: pointer.x / DPR, y: pointer.y / DPR, over: over.slice() };
  }

  /** Il tocco/clic cade sulla finestra della stanza (non sui comandi)? */
  private inView(pointer: Phaser.Input.Pointer) {
    const x = pointer.x / DPR;
    const y = pointer.y / DPR;
    return x >= VIEW.x && x <= VIEW.x + VIEW.w && y >= VIEW.y && y <= VIEW.y + VIEW.h;
  }

  onMove(pointer: Phaser.Input.Pointer) {
    const d = this.down;
    if (!d || pointer.id !== d.id || !pointer.isDown) return;
    const x = pointer.x / DPR;
    const y = pointer.y / DPR;
    if (!this.joy.active && Math.hypot(x - d.x, y - d.y) > 14) {
      // è un trascinamento: diventa un joystick
      this.joy = { active: true, x0: d.x, y0: d.y, x, y };
      this.playerPending = false;
    }
    if (this.joy.active) {
      this.joy.x = x;
      this.joy.y = y;
    }
  }

  onUp(pointer: Phaser.Input.Pointer) {
    const d = this.down;
    if (!d || pointer.id !== d.id) return;
    this.down = null;
    if (this.joy.active) {
      this.joy.active = false;
      return;
    }
    this.onPointer(pointer, d.over);
  }

  /** Converte una direzione sullo schermo in un passo sulla griglia isometrica (8 direzioni). */
  private screenToStep(vx: number, vy: number) {
    const a = vx / 32 + vy / 16; // verso +tx
    const b = vy / 16 - vx / 32; // verso +ty
    const m = Math.max(Math.abs(a), Math.abs(b));
    if (m < 1e-6) return { dx: 0, dy: 0 };
    return {
      dx: Math.abs(a) > 0.4 * m ? Math.sign(a) : 0,
      dy: Math.abs(b) > 0.4 * m ? Math.sign(b) : 0,
    };
  }

  /** Un passo nella direzione indicata; se c'è un ostacolo prova a scivolarci accanto. */
  private stepPlayer(dx: number, dy: number, run: boolean) {
    const me = this.player;
    if (me.moving || !me.alive || me.laughing || this.frozen || (!dx && !dy)) return;
    if (me.seat === this.room.stage && !this.ui?.perform?.active) this.leaveStage(me);
    const ms = run ? 105 : 145;
    const tryStep = (sx: number, sy: number) => {
      if (!sx && !sy) return false;
      const nx = me.tx + sx;
      const ny = me.ty + sy;
      if (!this.isFree(nx, ny, me)) return false;
      if (sx && sy && (!this.grid.walkable(me.tx + sx, me.ty) || !this.grid.walkable(me.tx, me.ty + sy))) return false;
      me.walk([{ tx: nx, ty: ny }], ms, () => this.tryPickup(me));
      return true;
    };
    if (tryStep(dx, dy)) return;
    if (dx && dy) {
      if (tryStep(dx, 0)) return;
      if (tryStep(0, dy)) return;
    } else if (dx) {
      if (tryStep(dx, 1) || tryStep(dx, -1)) return;
    } else if (tryStep(1, dy) || tryStep(-1, dy)) return;
  }

  /** Joystick e tastiera, controllati a ogni frame. */
  private manualMove() {
    let vx = 0;
    let vy = 0;
    let run = false;
    if (this.joy.active) {
      vx = this.joy.x - this.joy.x0;
      vy = this.joy.y - this.joy.y0;
      const len = Math.hypot(vx, vy);
      if (len < 14) return;
      run = len > 70;
    } else if (this.keys) {
      const k = this.keys;
      vx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
      vy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
      if (!vx && !vy) return;
      run = k.SHIFT.isDown;
      vx *= 32;
      vy *= 16;
    } else return;
    if (this.uiBusy() && !this.ui?.resist?.active) return;
    const { dx, dy } = this.screenToStep(vx, vy);
    this.playerPending = false;
    this.stepPlayer(dx, dy, run);
  }

  onPointer(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) {
    if (this.over) return;
    if (!this.inView(pointer)) return;
    if (this.ui?.resist?.active || this.frozen) return;
    const hit = over
      .map((o) => (o.getData ? (o.getData('contestant') as Contestant | undefined) : undefined))
      .find((c) => c && c.alive && !c.isPlayer && !c.hidden && !c.isGuest);
    if (hit) {
      audio.click();
      this.select(hit);
      this.feed('Bersaglio', `Hai scelto ${hit.short}. Ora premi un pulsante qui sotto per provare a farlo ridere.`, 0xffd166, 1, 2500);
      return;
    }
    if (!this.player.alive || this.player.laughing) return;
    const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    // mobili: si toccano anche più in alto della loro casella
    const it = this.interactableAt(wp.x, wp.y);
    if (it) {
      audio.click();
      this.goInteract(this.player, it);
      return;
    }
    const t = this.tileAt(wp.x, wp.y);
    if (!t) return;
    const goal: Pt | null = this.isFree(t.tx, t.ty, this.player) ? t : this.freeNear(t, this.player, 1);
    if (!goal) return;
    const path = this.grid.path(this.player.pos, goal);
    if (!path) return;
    this.playerPending = false;
    this.player.walk(path, 125, () => this.tryPickup(this.player));
    this.tapMarker(goal, path);
  }

  tileAt(x: number, y: number): Pt | null {
    const s0 = toScreen(0, 0);
    const dx = (x - s0.x) / 32;
    const dy = (y - s0.y) / 16;
    const t = { tx: Math.round((dx + dy) / 2), ty: Math.round((dy - dx) / 2) };
    return inGrid(t.tx, t.ty) ? t : null;
  }

  /** Segna la destinazione e, per un attimo, il percorso. */
  tapMarker(p: Pt, path: Pt[] = []) {
    const s = toScreen(p.tx, p.ty);
    const g = this.add.graphics().setDepth(s.y - 1);
    g.lineStyle(2, 0x00e5ff, 1);
    g.strokePoints(
      [
        new Phaser.Math.Vector2(s.x, s.y - 15),
        new Phaser.Math.Vector2(s.x + 30, s.y),
        new Phaser.Math.Vector2(s.x, s.y + 15),
        new Phaser.Math.Vector2(s.x - 30, s.y),
      ],
      true,
    );
    g.fillStyle(0x00e5ff, 0.18);
    g.fillPoints(
      [
        new Phaser.Math.Vector2(s.x, s.y - 15),
        new Phaser.Math.Vector2(s.x + 30, s.y),
        new Phaser.Math.Vector2(s.x, s.y + 15),
        new Phaser.Math.Vector2(s.x - 30, s.y),
      ],
      true,
    );
    this.tweens.add({ targets: g, alpha: 0, delay: 350, duration: 400, onComplete: () => g.destroy() });
    const dots = this.add.graphics().setDepth(-1000);
    dots.fillStyle(0x00e5ff, 0.6);
    for (const q of path.slice(0, -1)) {
      const d = toScreen(q.tx, q.ty);
      dots.fillCircle(d.x, d.y, 3);
    }
    this.tweens.add({ targets: dots, alpha: 0, delay: 200, duration: 500, onComplete: () => dots.destroy() });
  }

  select(c: Contestant | null) {
    if (this.selected && this.selected !== c) this.selected.ring.setVisible(false);
    this.selected = c;
    if (c) c.ring.setVisible(true);
  }

  /** Il bersaglio: quello toccato, altrimenti il più vicino. */
  currentTarget(): Contestant | null {
    const s = this.selected;
    if (s && s.alive && !s.hidden && !s.isGuest) return s;
    const others = this.alive().filter((c) => !c.isPlayer);
    if (!others.length) return null;
    return others.sort((a, b) => dist(a.pos, this.player.pos) - dist(b.pos, this.player.pos))[0];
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

  // ------------------------------------------------------------ ambiente

  interactableAt(x: number, y: number): Seat | Thing | null {
    for (let k = 0; k <= 3; k++) {
      const t = this.tileAt(x, y + k * 16);
      if (!t) continue;
      const seat = this.room.seats.find((s) => s.tx === t.tx && s.ty === t.ty);
      if (seat) return seat;
      const thing = this.room.things.find((th) => th.tiles.some((q) => q.tx === t.tx && q.ty === t.ty));
      if (thing) return thing;
    }
    return null;
  }

  private isSeat(x: Seat | Thing): x is Seat {
    return (x as Seat).h !== undefined;
  }

  /** Va vicino al mobile e lo usa. */
  goInteract(c: Contestant, it: Seat | Thing, onDone?: () => void) {
    const tiles = this.isSeat(it) ? [{ tx: it.tx, ty: it.ty }] : it.tiles;
    let best: Pt | null = null;
    for (const t of tiles) {
      const q = this.freeNear(t, c, 1);
      if (q && (!best || dist(q, c.pos) < dist(best, c.pos))) best = q;
    }
    const adjacent = tiles.some((t) => manhattan(t, c.pos) <= 1);
    const act = () => {
      if (!c.alive || c.laughing || this.frozen) return;
      this.useThing(c, it);
      onDone?.();
    };
    if (adjacent) return act();
    if (!best) return;
    const path = this.grid.path(c.pos, best);
    if (!path) return;
    if (c.isPlayer) this.playerPending = false;
    c.walk(path, c.isPlayer ? 150 : 220, act);
  }

  useThing(c: Contestant, it: Seat | Thing) {
    if (this.isSeat(it)) {
      if (it.by && it.by !== c) {
        if (c.isPlayer) this.feed('Occupato', `Sul ${it.name} c'è già qualcuno.`, 0xbbbbbb, 1, 2000);
        return;
      }
      c.sit(it);
      if (c.isPlayer) this.feed('Seduto', `Ti sei seduto sul ${it.name}: ti rilassi e la risata scende più in fretta. Tocca il pavimento per alzarti.`, 0x80ed99, 2, 3500);
      return;
    }
    const key = it.kind;
    const ready = (this.thingCd.get(key) ?? 0) <= this.elapsed;
    if (it.kind === 'armadio') return this.dress(c);
    if (it.kind === 'palco') return this.performOnStage(c);
    if (it.kind === 'frigo') return this.fridge(c);
    if (!ready) {
      if (c.isPlayer) this.feed(it.name, 'Qualcuno l\'ha appena usato. Riprova tra poco.', 0xbbbbbb, 1, 2000);
      return;
    }
    this.thingCd.set(key, this.elapsed + 14);
    if (it.kind === 'pianoforte') this.playPiano(c);
    else this.playJukebox(c);
  }

  /** Sale sul palco ed esibisce un numero davanti a tutta la stanza. */
  performOnStage(c: Contestant) {
    const st = this.room.stage;
    if (st.by && st.by !== c) {
      if (c.isPlayer) this.feed('Palco', 'Sul palco c\'è già qualcuno. Aspetta il tuo turno!', 0xbbbbbb, 1, 2000);
      return;
    }
    if ((this.thingCd.get('palco') ?? 0) > this.elapsed) {
      if (c.isPlayer) this.feed('Palco', `Il pubblico deve riprendersi: riprova tra ${Math.ceil((this.thingCd.get('palco') ?? 0) - this.elapsed)} secondi.`, 0xbbbbbb, 1, 2500);
      return;
    }
    this.thingCd.set('palco', this.elapsed + 30);
    c.sit(st);
    c.sprite.setScale(0.45, 0.45 * c.def.look.height);
    const act = pick(['standup', 'canzone', 'mimo'] as const);
    const name = c.isPlayer ? 'Sali tu' : `${c.short} sale`;
    this.banner(`${name} sul palco!\n${ACT_NAME[act]}`, '#ffd166');
    audio.fanfare();
    // riflettore sul palco, tutti si girano a guardare
    const s = toScreen(st.tx, st.ty);
    const light = this.add.graphics().setDepth(s.y + 10);
    light.fillStyle(0xfff3c4, 0.22);
    light.fillTriangle(s.x - 6, s.y - 260, s.x - 70, s.y, s.x + 70, s.y);
    light.fillStyle(0xfff3c4, 0.25);
    light.fillEllipse(s.x, s.y - 4, 120, 40);
    light.setAlpha(0);
    this.tweens.add({ targets: light, alpha: 1, duration: 300 });
    for (const o of this.alive()) if (o !== c && !o.busy && !o.moving) o.face(c);
    c.busy = true;
    const lines = STAGE_LINES[act];
    let li = 0;
    const sayNext = () => {
      if (li < lines.length && c.alive) {
        const text = lines[li++].replace(/\{A\}/g, c.short);
        c.say(text, 2600);
        if (c.isPlayer || this.nearPlayer(c, 9)) this.feed(`${c.isPlayer ? 'Tu' : c.short} sul palco`, text.replace(/\*/g, ''), 0xffd166, 2, 2600);
      }
    };
    const end = (score: number) => {
      this.stageEffect(c, act, score);
      this.later(1400, () => {
        this.tweens.add({ targets: light, alpha: 0, duration: 300, onComplete: () => light.destroy() });
        // si scende sempre dal palco, anche se nel frattempo si sta ridendo
        this.leaveStage(c);
        if (!c.laughing) c.busy = false;
      });
    };
    sayNext();
    if (c.isPlayer && this.ui?.perform) {
      this.playerPending = true;
      this.cameras.main.zoomTo(ZOOM * 1.15, 400, 'Sine.easeInOut');
      const p = this.ui.perform;
      p.onBeat = (ok) => {
        if (ok) this.tweens.add({ targets: c.sprite, y: -8, yoyo: true, duration: 120, onComplete: () => c.sprite.setY(2) });
        if (ok && act !== 'canzone') sayNext();
      };
      p.start(act, this.diff.sev + 0.2, (score) => {
        this.playerPending = false;
        this.cameras.main.zoomTo(ZOOM, 400, 'Sine.easeInOut');
        end(score);
      });
    } else {
      const score = rand(0.3, 0.95);
      this.later(2700, sayNext);
      this.later(5200, () => {
        if (this.over || !c.alive || c.laughing) {
          light.destroy();
          this.leaveStage(c);
          if (!c.laughing) c.busy = false;
          return;
        }
        end(score);
      });
    }
  }

  /** Fa scendere qualcuno dal palco su una casella libera lì vicino. */
  leaveStage(c: Contestant) {
    if (c.seat === this.room.stage) c.standUp();
    this.unstick(c, { tx: 19, ty: 6 });
  }

  /**
   * Se qualcuno è su una casella da cui non può uscire (es. il centro del
   * palco), lo sposta sulla casella libera più vicina.
   */
  unstick(c: Contestant, prefer?: Pt) {
    if (c.seat || c.moving || !c.alive) return;
    const near = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([dx, dy]) => this.grid.walkable(c.tx + dx, c.ty + dy));
    if (this.grid.walkable(c.tx, c.ty) && near) return;
    if (!this.grid.walkable(c.tx, c.ty) && near) return; // mobile con un lato libero: si esce a piedi
    const from = prefer ?? c.pos;
    const free = this.allFree(c).sort((a, b) => dist(a, from) - dist(b, from))[0];
    if (!free) return;
    c.setTile(free.tx, free.ty);
    this.tweens.add({ targets: c.sprite, y: -10, yoyo: true, duration: 140, onComplete: () => c.sprite.setY(2) });
  }

  /** L'effetto dell'esibizione su tutta la stanza: bene = risate, male = fischi. */
  stageEffect(c: Contestant, act: 'standup' | 'canzone' | 'mimo', score: number) {
    const style: Style = act === 'canzone' ? 'musicale' : act === 'mimo' ? 'fisico' : pick(['cinico', 'demenziale', 'parole'] as const);
    const text = STAGE_LINES[act][STAGE_LINES[act].length - 1].replace(/\{A\}/g, c.short);
    const gag = this.gen.custom(text, `stage:${act}:${c.def.id}`, style, 'evento', c.who, null, 12 + 36 * score);
    gag.fresh = 1;
    if (score >= 0.5) {
      audio.laughTrack(Math.min(1, score));
      this.floatText(c, score >= 0.8 ? 'OVAZIONE!' : 'applausi', '#80ed99', -24);
    } else if (score < 0.3) {
      audio.cricket();
      this.floatText(c, 'fischi...', '#ff8fa3', -24);
      // figuraccia: chi si è esibito fa fatica a restare serio
      if (c.isPlayer) this.applyLaugh(c, 12);
      else this.applyLaugh(c, 15 * c.temper.gain);
    }
    if (score < 0.2) return;
    for (const o of this.alive()) {
      if (o === c || dist(o.pos, c.pos) > 8) continue;
      this.hit(o, gag, c, 1, false);
    }
  }

  /** Armadio: ti travesti. Gli altri ti vedono e per un po' le tue gag valgono di più. */
  dress(c: Contestant) {
    const options = COSTUMES.filter((x) => x.id !== c.def.look.costume);
    const cos = pick(options);
    c.restyle({ ...c.def.look, costume: cos.id });
    c.costumeUntil = this.elapsed + 30;
    audio.whoosh();
    if (c.isPlayer || this.nearPlayer(c, 6)) audio.fanfare();
    this.floatText(c, `travestito da ${cos.name}`, '#b388eb', -18);
    if (c.isPlayer) {
      this.feed('Armadio', `Ti sei travestito da ${cos.name}! Per 30 secondi le tue gag fanno più effetto.`, 0xb388eb, 3, 3500);
    } else if (this.nearPlayer(c, 8)) {
      this.ticker(`${c.short} si è travestito da ${cos.name}.`);
    }
    // l'effetto sorpresa: chi è vicino fatica a restare serio
    for (const o of this.alive()) {
      if (o === c || dist(o.pos, c.pos) > 3) continue;
      if (o.isPlayer) this.applyLaugh(o, 5);
      else this.applyLaugh(o, 8 * o.temper.gain, undefined, c);
    }
  }

  fridge(c: Contestant) {
    audio.fridge();
    if (c.holding) {
      if (c.isPlayer) this.feed('Frigo', 'Hai già qualcosa in mano. Usalo prima!', 0xbbbbbb, 1, 2000);
      return;
    }
    const food = J.PROPS.filter((p) => ['banana', 'spaghetti', 'ananas'].includes(p.id));
    const p = pick(food);
    c.holding = p;
    c.refresh();
    c.say(`*apre il frigo e tira fuori ${p.id === 'spaghetti' ? 'gli spaghetti' : p.id === 'ananas' ? "un ananas" : 'una banana'}, serissimo*`, 2000);
    if (c.isPlayer) this.feed('Frigo', `Hai preso: ${p.name}. Usalo col pulsante Oggetto!`, 0x00e5ff, 2, 3000);
  }

  playPiano(c: Contestant) {
    c.busy = true;
    const line = pick([
      '*attacca una melodia struggentissima... che diventa la sigla di un cartone animato*',
      '*suona il "Notturno" di Chopin con due dita e il gomito*',
      '*fa un concerto drammatico, poi chiude il coperchio sulle proprie dita*',
    ]);
    c.say(line.replace('*', `*${c.short} `), 3800);
    if (c.isPlayer || this.nearPlayer(c, 7)) audio.piano();
    if (c.isPlayer) this.feed('Pianoforte', 'Tutti quelli vicini al pianoforte ti sentono suonare!', 0xff70a6, 2, 3000);
    this.later(2200, () => {
      if (this.over || !c.alive) return;
      const gag = this.gen.custom(line, 'piano', 'musicale', 'evento', c.who, null, 24);
      gag.fresh = this.gen.freshness(gag);
      this.gen.record(gag);
      for (const o of this.alive()) if (o !== c && dist(o.pos, c.pos) <= 4.5) this.hit(o, gag, c, 1, false);
    });
    this.later(3800, () => (c.busy = false));
  }

  playJukebox(c: Contestant) {
    c.busy = true;
    c.say(`*${c.short} mette su un pezzo e parte un balletto scatenato*`, 3000);
    if (c.isPlayer || this.nearPlayer(c, 8)) audio.jukebox();
    if (c.isPlayer) this.feed('Jukebox', 'Hai messo la musica: chi è vicino non resiste e balla!', 0xff9f1c, 2, 3000);
    const dancers = this.alive().filter((o) => dist(o.pos, c.pos) <= 5);
    for (const o of dancers) {
      if (o.seat || o.laughing) continue;
      this.tweens.add({ targets: o.sprite, y: -7, yoyo: true, repeat: 7, duration: 160, delay: Math.random() * 200, onComplete: () => o.sprite.setY(2) });
      this.tweens.add({ targets: o.sprite, angle: { from: -8, to: 8 }, yoyo: true, repeat: 7, duration: 160, onComplete: () => o.sprite.setAngle(0) });
    }
    this.later(1600, () => {
      if (this.over || !c.alive) return;
      const gag = this.gen.custom('*balletto scatenato*', 'jukebox', 'fisico', 'evento', c.who, null, 18);
      gag.fresh = this.gen.freshness(gag);
      this.gen.record(gag);
      for (const o of dancers) if (o !== c && o.alive) this.hit(o, gag, c, 1, false);
    });
    this.later(3000, () => (c.busy = false));
  }

  /** Mostra l'oggetto in mano mentre viene usato, con un'animazione per ogni tipo. */
  propShow(actor: Contestant, id: string, dur: number, target: Contestant) {
    const key = `prop-${id}`;
    const img = this.add.image(18, -30, key).setScale(0.55);
    actor.container.add(img);
    const fx = actor.faceX;
    const fy = actor.faceY;
    const end = () => this.tweens.add({ targets: img, alpha: 0, duration: 250, onComplete: () => img.destroy() });
    const hold = (ms: number) => this.later(ms, end);
    switch (id) {
      case 'banana':
        this.tweens.add({ targets: img, x: fx + 10, y: fy + 2, angle: -70, duration: 300 });
        this.tweens.add({ targets: img, angle: -60, yoyo: true, repeat: 6, duration: 160, delay: 320 });
        audio.tick(true);
        hold(dur);
        break;
      case 'trombetta':
        this.tweens.add({ targets: img, x: fx + 14, y: fy + 4, duration: 250 });
        this.tweens.add({ targets: img, scale: 0.7, yoyo: true, repeat: 2, duration: 200, delay: 260 });
        this.later(260, () => audio.honk());
        hold(dur);
        break;
      case 'gallina':
      case 'papera':
        this.tweens.add({ targets: img, scaleY: 0.32, yoyo: true, repeat: 3, duration: 140 });
        audio.squeak();
        if (id === 'papera') {
          // vola sulla testa del bersaglio
          this.later(700, () => {
            if (!img.active) return;
            const wx = actor.container.x + img.x;
            const wy = actor.container.y + img.y;
            img.destroy();
            const fly = this.add.image(wx, wy, key).setScale(0.55).setDepth(24000);
            const tx = target.container.x + target.faceX;
            const ty = target.container.y - target.headH + 4;
            this.tweens.add({ targets: fly, x: tx, duration: 450, ease: 'Linear' });
            this.tweens.add({
              targets: fly,
              y: Math.min(wy, ty) - 40,
              duration: 225,
              yoyo: true,
              ease: 'Quad.Out',
              onComplete: () => {
                fly.setPosition(tx, ty);
                this.later(dur - 1300, () => this.tweens.add({ targets: fly, alpha: 0, duration: 250, onComplete: () => fly.destroy() }));
              },
            });
          });
        } else hold(dur);
        break;
      case 'baffi':
        this.tweens.add({ targets: img, x: fx, y: fy + 5, scale: 0.4, duration: 280 });
        hold(dur);
        break;
      case 'occhiali':
        this.tweens.add({ targets: img, x: fx, y: fy, scale: 0.5, duration: 280 });
        hold(dur);
        break;
      case 'parrucca':
      case 'pentola':
        this.tweens.add({ targets: img, x: fx, y: -actor.headH + 6, scale: 0.6, duration: 300 });
        if (id === 'pentola') this.later(300, () => audio.clang());
        hold(dur);
        break;
      case 'palloncino':
        this.tweens.add({ targets: img, y: -actor.headH - 22, duration: 600, ease: 'Sine.Out' });
        this.tweens.add({ targets: img, x: 22, yoyo: true, repeat: 4, duration: 400 });
        hold(dur);
        break;
      case 'carta':
        this.tweens.add({ targets: img, angle: 360, repeat: 2, duration: 500 });
        hold(dur);
        break;
      case 'ananas':
        this.tweens.add({ targets: img, x: 0, y: -26, duration: 250 });
        this.tweens.add({ targets: img, angle: { from: -18, to: 18 }, yoyo: true, repeat: 5, duration: 300 });
        hold(dur);
        break;
      case 'spaghetti':
        this.tweens.add({ targets: img, x: fx, y: -actor.headH + 4, scale: 0.6, duration: 300 });
        hold(dur);
        break;
      case 'mistero': {
        this.tweens.add({ targets: img, scale: 0.9, yoyo: true, duration: 220 });
        audio.fanfare();
        for (let i = 0; i < 14; i++) {
          const col = Phaser.Utils.Array.GetRandom([0xff70a6, 0xffd166, 0x56cfe1, 0x80ed99, 0xb388eb]);
          const p = this.add.rectangle(18, -36, 4, 7, col);
          actor.container.add(p);
          this.tweens.add({
            targets: p,
            x: 18 + (Math.random() - 0.5) * 80,
            y: -36 - 30 - Math.random() * 40,
            angle: 360,
            alpha: 0,
            duration: 900,
            onComplete: () => p.destroy(),
          });
        }
        hold(dur);
        break;
      }
      default:
        hold(dur);
    }
  }

  /** Un po' di movimento del corpo per facce e imitazioni. */
  bodyShow(actor: Contestant, kind: string) {
    const sp = actor.sprite;
    const sx = sp.scaleX;
    const sy = sp.scaleY;
    if (kind === 'faccia') {
      this.tweens.add({ targets: sp, scaleX: sx * 1.18, scaleY: sy * 0.86, yoyo: true, repeat: 3, duration: 180, onComplete: () => sp.setScale(sx, sy) });
    } else if (kind === 'imitazione') {
      let n = 0;
      this.time.addEvent({ delay: 260, repeat: 5, callback: () => sp.setFlipX(++n % 2 === 0) });
      this.tweens.add({ targets: sp, y: -4, yoyo: true, repeat: 5, duration: 130, onComplete: () => sp.setY(2) });
    } else {
      this.tweens.add({ targets: sp, y: -6, yoyo: true, duration: 160, onComplete: () => sp.setY(2) });
    }
  }

  performGag(actor: Contestant, target: Contestant, gag: Gag) {
    actor.busy = true;
    actor.face(target);
    if (actor.costumeUntil > this.elapsed) gag.power *= 1.25;
    const visible = actor.isPlayer || target.isPlayer || this.nearPlayer(actor, 7);
    if (visible) {
      if (gag.prop) this.propShow(actor, gag.prop, clamp(1600 + gag.text.length * 40, 2600, 6000), target);
      else this.bodyShow(actor, gag.kind);
    }
    gag.fresh = this.gen.freshness(gag);
    this.gen.record(gag);
    const dur = clamp(1600 + gag.text.length * 40, 2600, 6000);
    const involvesMe = actor.isPlayer || target.isPlayer;
    if (involvesMe) {
      actor.say(gag.text, dur);
      if (actor.isPlayer) {
        this.feed(`Tu → ${target.short}`, gag.text.replace(/\*/g, ''), 0x00e5ff, 3, dur);
        audio.speak(gag.text, this.pitchOf(actor), 1.1);
      }
    } else if (this.nearPlayer(actor, 6)) {
      this.popIcon(actor, 'ic-talk');
    }
    // chi è vicino si gira a guardare
    for (const o of this.alive()) {
      if (o !== actor && !o.isPlayer && !o.busy && !o.moving && dist(o.pos, actor.pos) <= 3) o.face(actor);
    }
    if (!actor.isPlayer) this.aiGags++;
    const hitAt = target.isPlayer ? 250 : actor.isPlayer ? 500 : Math.min(dur * 0.55, 2000);
    this.later(hitAt, () => {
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
    this.later(dur, () => {
      actor.busy = false;
      if (!actor.isPlayer) this.aiGags = Math.max(0, this.aiGags - 1);
    });
  }

  affinity(c: Contestant, style: Style) {
    if (c.def.weakTo === style || c.def.weaks?.includes(style)) return 1.8;
    if (c.def.strongVs === style) return 0.5;
    return 1;
  }

  hit(c: Contestant, gag: Gag, actor: Contestant, mult: number, bystander: boolean) {
    if (!c.alive || c.hidden || c.laughing || c.isGuest) return;
    const aff = this.affinity(c, gag.style);
    const power = gag.power * aff * (gag.fresh ?? 1) * c.temper.gain * actor.temper.power * mult * rand(0.85, 1.15);

    if (c.isPlayer) {
      if (this.ui?.lastChance?.active || this.ui?.stare?.active || this.ui?.perform?.active) return;
      const hurt = power * this.diff.hurt;
      // scopri i tuoi punti deboli quando ti colpiscono... e lo scoprono anche gli altri
      if (!bystander && aff > 1) {
        if (!c.knownWeak.has(gag.style)) {
          const left = (c.def.weaks?.length ?? 1) - c.knownWeak.size - 1;
          this.feed(
            'Punto debole',
            `Ti hanno beccato: ${styleWord(gag.style)} è un tuo punto debole. Ora lo sanno tutti!${left > 0 ? ` Ne hai ancora ${left} da scoprire.` : ''}`,
            0xef476f,
            4,
            4500,
          );
        }
        c.knownWeak.add(gag.style);
        c.weakKnown = true;
        this.floatText(c, 'punto debole!', '#ef476f', -18);
      } else if (!bystander && aff < 1) {
        if (!c.strongKnown) this.feed('Immune', `Sei immune a: ${styleWord(gag.style)}. Ti fa ridere molto meno.`, 0x80ed99, 3, 3500);
        c.strongKnown = true;
      }
      const resist = this.ui?.resist;
      if (bystander || !resist) {
        this.applyLaugh(c, hurt, gag, actor);
        return;
      }
      if (resist.active) {
        this.applyLaugh(c, hurt * 0.8, gag, actor);
        return;
      }
      const name = actor.alive ? actor.short : 'La regia';
      audio.alert();
      audio.speak(gag.text, this.pitchOf(actor));
      // primo piano: la telecamera si stringe su di te
      this.cameras.main.zoomTo(ZOOM * 1.25, 380, 'Sine.easeInOut');
      const severity = (c.meter / 100) * 0.55 + (aff > 1 ? 0.35 : 0) + this.diff.sev;
      if (aff > 1) this.cameras.main.shake(220, 0.006);
      resist.start({ attacker: name, text: gag.text, severity, weak: aff > 1, modes: this.diff.modes }, (r) => {
        this.cameras.main.zoomTo(ZOOM, 420, 'Sine.easeInOut');
        if (r.factor < 0.5) audio.ding();
        else if (r.factor >= 1) {
          audio.boing();
          audio.laughTrack(0.4);
        }
        this.applyLaugh(c, hurt * r.factor, gag, actor);
      });
      return;
    }

    if (!bystander) {
      if (aff > 1) {
        c.weakKnown = true;
        this.floatText(c, 'punto debole!', '#ffd166', -18);
        if (actor.isPlayer) this.feed('Scoperto!', `${c.short} non resiste a: ${styleWord(gag.style)}. Insisti con quello!`, 0x80ed99, 3, 3500);
      } else if (aff < 1) {
        c.strongKnown = true;
        this.floatText(c, 'non mi tocca', '#c0c6d0', -18);
        if (actor.isPlayer) this.feed('Niente da fare', `${c.short} è immune a: ${styleWord(gag.style)}. Prova altro.`, 0x8d99ae, 3, 3500);
      } else if ((gag.fresh ?? 1) < 0.5) {
        this.floatText(c, 'già sentita...', '#c0c6d0', -18);
      }
      if (gag.tormentone) this.floatText(c, 'tormentone!', '#ff70a6', -34);
    }
    this.applyLaugh(c, power, gag, actor);
  }

  applyLaugh(c: Contestant, amt: number, gag?: Gag, actor?: Contestant) {
    if (!c.alive || c.laughing || c.hidden || c.isGuest) return;
    const before = c.meter;
    c.meter += amt;
    // si sente che sta trattenendo la risata
    if (!c.isPlayer && this.nearPlayer(c, 6) && ((before < 45 && c.meter >= 45) || (before < 72 && c.meter >= 72)) && c.meter < 100) {
      audio.chuckle(this.pitchOf(c));
      this.floatText(c, c.meter >= 72 ? 'pfff...' : 'mmh...', '#ffb3c6', -20);
    }
    if (amt >= 1 && (c.isPlayer || this.nearPlayer(c, 5))) this.floatText(c, `+${Math.round(amt)}`, '#ff8fa3');
    c.refresh();
    if (c.meter < 100) return;
    // ultima possibilità per il giocatore (una ogni 35 secondi)
    const lc = this.ui?.lastChance;
    if (c.isPlayer && lc && !this.frozen) {
      if (lc.active) {
        c.meter = 99.5;
        return;
      }
      if (this.elapsed >= this.lastChanceAt) {
        c.meter = 99.5;
        this.lastChanceAt = this.elapsed + this.diff.lastChance;
        audio.heartbeat();
        lc.start((saved) => {
          if (!c.alive || c.laughing) return;
          if (saved) {
            c.meter = 78;
            c.refresh();
            audio.ding();
            this.floatText(c, 'salvato!', '#80ed99', -10);
          } else {
            c.meter = 100;
            this.laughOut(c, actor, gag);
          }
        });
        return;
      }
    }
    this.laughOut(c, actor, gag);
  }

  laughOut(c: Contestant, actor?: Contestant, gag?: Gag) {
    if (c.isPlayer) this.playerPending = false;
    c.laughing = true;
    c.busy = true;
    c.stop();
    c.meter = 100;
    c.setMood('laugh');
    c.tears();
    audio.laugh(this.pitchOf(c));
    this.laughStyle(c);
    c.warnings++;
    c.drawBar();
    const by = actor && actor !== c && actor.def && actor.def.id !== 'regia' ? actor : undefined;
    if (by) {
      by.laughsCaused++;
      if (gag) this.gen.addTormentone(by.def.id, gag);
    }
    if (by?.isPlayer) audio.laughTrack(1);
    else if (this.nearPlayer(c, 6)) audio.laughTrack(0.5);
    // la risata è contagiosa
    this.later(500, () => {
      for (const o of this.alive()) {
        if (o === c || dist(o.pos, c.pos) > 1.5) continue;
        this.applyLaugh(o, 5 * o.temper.gain, undefined, c);
      }
    });
    // entrano i conduttori
    this.hostQueue.push({ c, elim: c.warnings >= 2, by });
    this.later(900, () => this.runHost());
  }

  /** Ognuno cede a modo suo, secondo il carattere. */
  laughStyle(c: Contestant) {
    const sp = c.sprite;
    const kind = c.isPlayer ? 'base' : c.def.temper;
    switch (kind) {
      case 'esagerato':
        c.say(pick(['AHAHAHAH! BASTA! AHAHAH!', 'NO VI PREGO AHAHAHAH!']), 2600, 0xffe066);
        this.tweens.add({ targets: sp, angle: 82, y: 10, duration: 220, ease: 'Quad.In' });
        this.tweens.add({ targets: sp, x: { from: -3, to: 3 }, yoyo: true, repeat: 14, duration: 70, delay: 230 });
        break;
      case 'timido':
        c.say(pick(['ihihih... scusate...', 'pfff... ihih... no...']), 2400, 0xffe066);
        this.tweens.add({ targets: sp, scaleX: sp.scaleX * 0.85, scaleY: sp.scaleY * 0.9, duration: 200 });
        this.tweens.add({ targets: sp, angle: { from: -3, to: 3 }, yoyo: true, repeat: 10, duration: 90 });
        break;
      case 'imperturbabile':
        c.say('HA.', 1800, 0xffe066);
        this.tweens.add({ targets: sp, y: -10, yoyo: true, duration: 140 });
        break;
      case 'chiacchierone':
        c.say(pick(['AH-hic-AHAH-hic-AH!', 'ahahah-hic-scusa-hic-AHAH!']), 2600, 0xffe066);
        this.tweens.add({ targets: sp, y: -8, yoyo: true, repeat: 7, duration: 120, ease: 'Quad.Out' });
        break;
      case 'permaloso':
        c.say(pick(['No dai, non vale! AHAHAH', 'Non è divertente! AHAHAHAH']), 2600, 0xffe066);
        this.time.addEvent({ delay: 120, repeat: 9, callback: () => (sp.isTinted ? sp.clearTint() : sp.setTint(0xff8f8f)) });
        this.tweens.add({ targets: sp, angle: { from: -6, to: 6 }, yoyo: true, repeat: 7, duration: 100 });
        break;
      default:
        c.say(pick(J.LAUGHS), 1800, 0xffe066);
        this.tweens.add({ targets: sp, angle: { from: -8, to: 8 }, yoyo: true, repeat: 6, duration: 90 });
    }
  }

  /** Rimette il personaggio in piedi dopo la risata. */
  resetPose(c: Contestant) {
    this.tweens.killTweensOf(c.sprite);
    const h = c.def.look.height * (c.seat ? 0.86 : 1);
    c.sprite.setAngle(0).setPosition(0, 2).setScale(0.45, 0.45 * h);
    if (!c.isGuest) c.sprite.clearTint();
  }

  // ------------------------------------------------------------ conduttori

  /** Il gioco si ferma, la telecamera va su chi ha riso, entra il conduttore. */
  runHost() {
    if (this.hostBusy || this.over) return;
    const call = this.hostQueue.shift();
    if (!call) return;
    this.hostBusy = true;
    this.frozen = true;
    const { c, elim, by } = call;
    const cam = this.cameras.main;
    const where = this.where(c);
    const who = c.isPlayer ? 'TU' : c.short;

    // telecamera e riflettore
    cam.stopFollow();
    cam.pan(c.container.x, c.container.y - 20, 550, 'Sine.easeInOut');
    const spot = this.add.graphics().setDepth(14000);
    spot.lineStyle(3000, 0x000000, 0.6);
    spot.strokeCircle(c.container.x, c.container.y - 30, 1500 + 70);
    spot.setAlpha(0);
    this.tweens.add({ targets: spot, alpha: 1, duration: 300 });
    const rec = this.add
      .text(c.container.x + 6, c.container.y - 150, 'REPLAY', { fontFamily: FONT, fontSize: '14px', color: '#ef476f', fontStyle: 'bold', stroke: '#000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(14001)
      .setResolution(3);
    const dot = this.add.circle(rec.x - rec.width / 2 - 8, rec.y, 4, 0xef476f).setDepth(14001);
    this.tweens.add({ targets: dot, alpha: 0.2, yoyo: true, repeat: 8, duration: 220 });

    audio.fanfare();
    this.banner(elim ? `${who} ELIMINATO\n${where}` : `AMMONIZIONE: ${who}\n${where}`, elim ? '#ef476f' : '#ffd166');
    this.ticker(
      elim
        ? `${c.isPlayer ? 'Sei stato eliminato' : `${c.short} eliminato`} in ${where}${by ? ` (colpa di ${by.isPlayer ? 'te' : by.short})` : ''}`
        : `${c.isPlayer ? 'Hai riso' : `${c.short} ha riso`} in ${where}${by ? ` (colpa di ${by.isPlayer ? 'te' : by.short})` : ''}`,
    );

    // il conduttore appare accanto
    const h = HOSTS[this.hostN++ % HOSTS.length];
    const hdef = generateCharacter(new Set());
    hdef.id = `host-${this.hostN}`;
    hdef.name = h.name;
    hdef.look = { ...h.look };
    const hp = this.freeNear(c.pos, c, 2) ?? c.pos;
    const host = new Contestant(this, hdef, false, hp.tx, hp.ty);
    host.customShort = h.name;
    host.isGuest = true;
    host.label.setText(h.name).setColor('#ffd166');
    host.sprite.disableInteractive();
    host.container.setScale(0.2).setAlpha(0);
    host.face(c);
    this.tweens.add({ targets: host.container, scale: 1, alpha: 1, duration: 300, ease: 'Back.Out' });

    const name = c.isPlayer ? 'tu' : c.short;
    const blame = by ? (by.isPlayer ? ' Ed è merito tuo!' : ` Merito di ${by.short}.`) : '';
    const line = c.isPlayer
      ? elim
        ? `Fermi tutti! Hai riso di nuovo, qui in ${where}. Mi dispiace: sei fuori!`
        : `Fermi tutti! Ti abbiamo visto ridere in ${where}. Prima ammonizione!`
      : elim
        ? pick([`${c.short}, è la seconda risata. Mi dispiace: sei fuori!`, `Seconda ammonizione per ${c.short}. Accompagnatelo all'uscita!`]) + blame
        : pick([`Fermi tutti! ${c.short} ha riso, in ${where}. Prima ammonizione!`, `L'abbiamo visto tutti: ${name} ha ceduto. Cartellino giallo!`]) + blame;
    this.later(450, () => {
      host.say(line, 2600, 0xfff3c4);
      this.feed(h.name, line, 0xffd166, 4, 3500);
      audio.speak(line, this.pitchOf(host), 1.08);
      if (elim) audio.wahwah();
      else audio.buzzer();
    });

    this.later(2900, () => {
      this.tweens.add({ targets: [spot, rec, dot], alpha: 0, duration: 250, onComplete: () => (spot.destroy(), rec.destroy(), dot.destroy()) });
      this.tweens.add({ targets: host.container, scale: 0.2, alpha: 0, duration: 250, onComplete: () => host.destroy() });
      c.clearBubble();
      c.laughing = false;
      this.resetPose(c);
      c.setMood('flat');
      if (elim) this.eliminate(c);
      else {
        c.meter = 15;
        c.busy = false;
        c.refresh();
      }
      // torna sul giocatore
      const back = this.player.container;
      cam.pan(back.x, back.y - 40, 450, 'Sine.easeInOut', false, (_c, p) => {
        if (p >= 1) cam.startFollow(this.player.container, true, 0.12, 0.12, 0, 40);
      });
      this.later(500, () => {
        this.frozen = false;
        this.hostBusy = false;
        if (this.hostQueue.length) this.runHost();
      });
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
    c.walk(path, 130, () => {
      this.tweens.add({
        targets: c.container,
        alpha: 0,
        duration: 400,
        onComplete: () => {
          if (c.isPlayer) c.container.setVisible(false);
          else c.destroy();
        },
      });
    });
    const left = this.alive(true);
    if (c.isPlayer) {
      this.playerOut = true;
      if (left.length <= 1) this.later(1800, () => this.crownWinner(left[0]));
      else this.uiEvents.push({ type: 'out', canReenter: !this.reentryUsed });
    } else if (left.length <= 1) this.later(1800, () => this.crownWinner(left[0]));
  }

  /** Da eliminato chiedi alla regia di rientrare: per un minuto puoi solo far ridere. */
  requestReentry() {
    if (this.reentryUsed || this.over || !this.playerOut) return;
    this.reentryUsed = true;
    const me = this.player;
    me.isGuest = true;
    me.alive = true;
    me.busy = false;
    me.laughing = false;
    me.meter = 0;
    me.container.setVisible(true).setAlpha(0);
    me.setTile(DOOR.tx, DOOR.ty);
    me.label.setText('TU · ospite').setColor('#ffd166');
    me.sprite.setTint(0xfff1a8);
    this.tweens.add({ targets: me.container, alpha: 1, duration: 400 });
    this.guestLeft = GUEST_TIME;
    this.playerCd = 0;
    this.cameras.main.startFollow(me.container, true, 0.12, 0.12, 0, 40);
    audio.fanfare();
    audio.applause(1);
    this.banner('LA REGIA HA DETTO SÌ!\nRientri come ospite', '#ffd166');
    const line = `Rientri come ospite per ${GUEST_TIME} secondi. Non puoi ridere né essere colpito: fai ridere più gente che puoi!`;
    this.feed('Regia', line, 0xffd166, 4, 6000);
    audio.speak('La regia ha detto sì! Rientri come ospite. Fai ridere più gente che puoi!', 1, 1.1);
    this.ticker(`${me.def.name} rientra come ospite!`);
  }

  // ------------------------------------------------------------ AI

  aiTick(c: Contestant, dt: number) {
    if (c.busy || c.moving || c.laughing || c.hidden) return;
    c.cooldown -= dt * this.aggression();
    c.wander -= dt;
    if (c.cooldown <= 0) {
      if (this.aiGags >= MAX_AI_GAGS) {
        c.cooldown = rand(1, 2.5);
        return;
      }
      c.cooldown = (rand(10, 17) / c.temper.rate) * Math.sqrt(this.alive(true).length / 12);
      this.aiAttack(c);
      return;
    }
    if (c.wander <= 0) {
      c.wander = rand(3, 7);
      // ogni tanto si gode l'ambiente: si traveste, si siede, suona
      const r = Math.random();
      if (r < 0.07) {
        const wardrobe = this.room.things.find((t) => t.kind === 'armadio')!;
        if (dist(wardrobe.tiles[0], c.pos) < 9) {
          this.goInteract(c, wardrobe);
          c.wander = rand(6, 10);
          return;
        }
      } else if (r < 0.17 && !c.seat) {
        const seat = this.room.seats.filter((s) => !s.by && dist(s, c.pos) < 6).sort((a, b) => dist(a, c.pos) - dist(b, c.pos))[0];
        if (seat) {
          this.goInteract(c, seat);
          c.wander = rand(7, 12);
          return;
        }
      } else if (r < 0.24 && r >= 0.21) {
        const stage = this.room.things.find((t) => t.kind === 'palco')!;
        if (!this.room.stage.by && (this.thingCd.get('palco') ?? 0) <= this.elapsed && dist(this.room.stage, c.pos) < 12) {
          this.goInteract(c, stage);
          return;
        }
      } else if (r < 0.21) {
        const th = this.room.things.find(
          (t) => (t.kind === 'pianoforte' || t.kind === 'jukebox') && dist(t.tiles[0], c.pos) < 6 && (this.thingCd.get(t.kind) ?? 0) <= this.elapsed,
        );
        if (th) {
          this.goInteract(c, th);
          return;
        }
      }
      if (c.seat) return;
      const special = this.props.find((p) => p.def.special);
      if (!c.holding && special && chance(0.5)) {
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
      // ogni tanto cambia stanza
      if (chance(0.15)) {
        const opts = this.allFree(c).filter((p) => manhattan(p, c.pos) > 6);
        if (opts.length) {
          const path = this.grid.path(c.pos, pick(opts));
          if (path) c.walk(path, 230);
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
    if (path) c.walk(path, 220, () => this.tryPickup(c));
  }

  canTargetPlayer() {
    const me = this.player;
    return this.elapsed > this.diff.grace && !this.uiBusy() && !me.laughing && me.alive && !me.isGuest && !this.frozen;
  }

  aiAttack(c: Contestant, forced?: Contestant) {
    const others = this.alive().filter((o) => o !== c);
    if (!others.length) return;
    let target: Contestant | undefined;
    const g = c.grudge;
    if (forced) target = forced;
    else if (g && g.alive && !g.hidden && !g.isGuest && (!g.isPlayer || this.canTargetPlayer())) {
      target = g;
      c.grudge = null;
    } else {
      target = weightedPick(others, (o) => {
        if (o.laughing) return 0;
        if (o.isPlayer && !this.canTargetPlayer()) return 0;
        let w = 1 + o.meter / 40;
        if (o.def.weakTo === c.def.style) w += 1.2;
        if (o.isPlayer) w *= this.diff.weight;
        return w / (1 + dist(o.pos, c.pos) * 0.3);
      });
    }
    if (!target) return;
    const t = target;
    c.busy = true;
    const abort = () => {
      c.setAlert(false);
      c.busy = false;
      c.cooldown = 1.5;
    };
    if (t.isPlayer) {
      // ti ha puntato: lo vedi arrivare e puoi scappare
      c.setAlert(true);
      if (this.nearPlayer(c, 9)) audio.uhoh();
      if (dist(c.pos, t.pos) > 4) this.feed('Attenzione', `${c.short} ti ha puntato! Allontanati se non vuoi rischiare.`, 0xef476f, 2, 2500);
    }
    this.approach(c, t, () => {
      if (this.over || !c.alive || c.laughing) return abort();
      // piccola pausa prima di attaccare: è il momento per scappare
      this.later(t.isPlayer ? 650 : 0, () => {
        if (this.over || !c.alive || c.laughing) return abort();
        if (!t.alive || t.hidden || t.isGuest || this.frozen || (t.isPlayer && !this.canTargetPlayer())) return abort();
        if (t.isPlayer && manhattan(c.pos, t.pos) > REACH + 1) {
          c.say(pick(['Ehi, dove scappi?', 'Torna qui!', 'Tanto ti prendo dopo.', 'Coniglio!']), 1600);
          this.feed('Schivato', `Sei scappato da ${c.short}.`, 0x80ed99, 2, 2000);
          abort();
          c.cooldown = 4;
          return;
        }
        c.setAlert(false);
        this.performGag(c, t, this.aiChooseGag(c, t));
      });
    }, t.isPlayer ? 260 : 230);
  }

  aiChooseGag(c: Contestant, t: Contestant): Gag {
    // la voce gira: se il tuo punto debole è noto, lo usano contro di te
    if (t.isPlayer && t.knownWeak.size && chance(0.65)) {
      const w = pick([...t.knownWeak]);
      return w === 'imitatore' && chance(0.5) ? this.gen.imitazione(c.who, t.who) : this.gen.battuta(w, c.who, t.who);
    }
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

  /** Un pannello di gioco (prova, tempo comico, sguardi, ultima possibilità) è aperto. */
  uiBusy() {
    const u = this.ui;
    return !!u && (u.resist?.active || u.delivery?.active || u.stare?.active || u.lastChance?.active || u.perform?.active);
  }

  playerReady() {
    const me = this.player;
    return me.alive && !me.laughing && this.playerCd <= 0 && !this.playerPending && !this.over && !this.frozen && !this.uiBusy();
  }

  /** Premi un pulsante: se il bersaglio è lontano ci vai da solo, poi parte la gag. */
  playerAct(id: ActionId) {
    if (!this.playerReady()) return;
    audio.click();
    if (id === 'extra' && !this.player.holding && !this.gen.hasTormentone(this.player.def.id)) {
      this.feed('Oggetti', 'Non hai oggetti: cammina sopra a uno di quelli sparsi per terra per raccoglierlo.', 0xffd166, 2, 3500);
      return;
    }
    const t = this.currentTarget();
    if (!t) return;
    this.select(t);
    const go = () => {
      this.playerPending = false;
      if (!this.player.alive || this.player.laughing || !t.alive || t.hidden || this.frozen) return;
      this.doPlayerAct(id, t);
    };
    if (manhattan(this.player.pos, t.pos) > REACH) {
      this.playerPending = true;
      this.approach(this.player, t, go, 125);
    } else go();
  }

  /** Sfida di sguardi: un duello a ritmo, faccia a faccia. */
  private startStare(t: Contestant) {
    const me = this.player;
    const stare = this.ui?.stare;
    if (!stare) return;
    me.stop();
    me.face(t);
    t.face(me);
    this.playerPending = true;
    me.say(`*fissa ${t.short} negli occhi, senza battere ciglio*`, 5200);
    this.cameras.main.zoomTo(ZOOM * 1.2, 380, 'Sine.easeInOut');
    stare.start(t.short, me.sprite.texture.key, t.sprite.texture.key, (r) => {
      this.cameras.main.zoomTo(ZOOM, 420, 'Sine.easeInOut');
      this.playerPending = false;
      this.playerCd = 2.2;
      if (this.over || !me.alive || !t.alive || t.hidden) return;
      let gain = (5 + 6 * r.hits) * t.temper.gain * (r.hits >= 5 ? 1.4 : 1);
      if (me.costumeUntil > this.elapsed) gain *= 1.25;
      if (r.hits >= 5) {
        audio.laughTrack(0.8);
        t.say(pick(['Non ce la faccio a guardarti!', 'Smettila di fissarmi!', 'Ok ok, hai vinto tu...']), 1800);
      } else if (r.hits <= 2) audio.cricket();
      this.applyLaugh(t, gain, undefined, me);
      if (r.misses > 0 && !me.isGuest) this.applyLaugh(me, r.misses * 5);
    });
  }

  private doPlayerAct(id: ActionId, t: Contestant) {
    const me = this.player;
    if (id === 'sguardo') return this.startStare(t);
    let gag: Gag | null = null;
    if (id === 's0' || id === 's1' || id === 's2') {
      const i = Number(id[1]);
      gag = this.gen.battuta(this.offered[i], me.who, t.who);
      const pool = PLAYER_STYLES.filter((s) => !this.offered.includes(s));
      this.offered[i] = pick(pool);
    } else if (id === 'faccia') gag = this.gen.faccia(me.who, t.who);
    else if (id === 'imitazione') gag = this.gen.imitazione(me.who, t.who);
    else if (me.holding) {
      const p = me.holding;
      me.holding = null;
      me.refresh();
      this.respawnLater(p);
      gag = this.gen.oggetto(p, me.who, t.who);
    } else gag = this.gen.tryTormentone(me.who, t.who);
    if (!gag) return;
    me.stop();
    me.face(t);
    // da ospite le tue gag valgono un po' di più: sei la sorpresa della puntata
    if (me.isGuest) gag.power *= 1.25;
    const g = gag;
    const delivery = this.ui?.delivery;
    if (!delivery) {
      this.performGag(me, t, g);
      this.playerCd = 2.4;
      return;
    }
    // tempo comico: prima la preparazione, poi tocchi al momento giusto
    this.playerPending = true;
    const setup = delivery.start(t.short, g.text, (r) => {
      this.playerPending = false;
      if (this.over || !me.alive || me.laughing || !t.alive || t.hidden) return;
      // combo: insistere sullo stesso bersaglio paga
      if (this.comboTarget === t && this.elapsed - this.comboT < 10) this.comboN = Math.min(4, this.comboN + 1);
      else this.comboN = 1;
      this.comboTarget = t;
      this.comboT = this.elapsed;
      const combo = 1 + 0.2 * (this.comboN - 1);
      g.power *= r.mult * combo;
      if (r.perfect) audio.rimshot();
      else if (r.mult < 1) audio.cricket();
      this.floatText(me, r.label, r.mult >= 1.2 ? '#80ed99' : r.mult >= 1 ? '#ffffff' : '#ff8fa3', -10);
      if (this.comboN >= 2) this.floatText(t, `INCALZA x${combo.toFixed(1)}`, '#56cfe1', -48);
      this.performGag(me, t, g);
      this.playerCd = 1.6;
      if (g.power >= 30) this.later(700, () => audio.laughTrack(Math.min(1, g.power / 50)));
    });
    me.say(setup ? `${setup} ...` : '...', 4000);
  }

  // ------------------------------------------------------------ scripted scenes

  runScene() {
    const free = this.alive().filter((c) => !c.isPlayer && !c.busy && !c.moving && !c.laughing);
    if (free.length < 2) return;
    const sc = this.leastUsedScene();
    const A = weightedPick(free, (c) => (c.def.style === sc.style ? 3 : 1) * (this.nearPlayer(c, 6) ? 3 : 1))!;
    const B = free.filter((c) => c !== A).sort((a, b) => dist(a.pos, A.pos) - dist(b.pos, A.pos))[0];
    A.busy = true;
    B.busy = true;
    this.sceneUse.set(sc.title, (this.sceneUse.get(sc.title) ?? 0) + 1);
    this.ticker(`Scena "${sc.title}" in ${this.where(A)}: ${A.short} e ${B.short}`);
    const abort = () => {
      if (!A.laughing) A.busy = false;
      if (!B.laughing) B.busy = false;
    };
    this.approach(B, A, () => {
      B.face(A);
      A.face(B);
      let i = 0;
      const next = () => {
        if (this.over) return;
        if (this.frozen) {
          this.later(500, next);
          return;
        }
        if (!A.alive || !B.alive || A.laughing || B.laughing) return abort();
        const line = sc.lines[i];
        const who = line.who === 'A' ? A : B;
        const text = line.text.replace(/\{A\}/g, A.short).replace(/\{B\}/g, B.short);
        const dur = clamp(1400 + text.length * 38, 2000, 4600);
        const near = this.nearPlayer(A, 5);
        if (near) {
          who.say(text, dur);
          this.feed(who.short, text.replace(/\*/g, ''), STYLE_COLOR[sc.style], 2, dur);
        } else this.popIcon(who, 'ic-scene');
        i++;
        if (i < sc.lines.length) {
          this.later(dur * 0.85 + 150, next);
          return;
        }
        this.later(Math.min(1600, dur * 0.6), () => {
          if (this.over) return;
          const gag = this.gen.custom(text, `sc:${sc.title}`, sc.style, 'scena', A.who, null);
          gag.fresh = this.gen.freshness(gag);
          this.gen.record(gag);
          for (const o of this.alive()) {
            if (o === A) continue;
            if (dist(o.pos, A.pos) <= 3.2) this.hit(o, gag, A, o === B ? 0.8 : 1, false);
          }
        });
        this.later(dur, abort);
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
    // a volte rientra un eliminato, altrimenti un ospite a sorpresa
    const outs = this.eliminated.filter((c) => !c.isPlayer);
    const returning = outs.length && chance(0.5) ? pick(outs) : null;
    const g = pick(J.GUESTS);
    const def = generateCharacter(new Set());
    def.id = `guest-${this.guestN++}`;
    def.temper = 'esagerato';
    let gname = g.name;
    let gline = g.line;
    let gstyle = g.style;
    if (returning) {
      def.name = returning.def.name;
      def.look = { ...returning.def.look };
      def.style = returning.def.style;
      gname = returning.short;
      const b = this.gen.battuta(returning.def.style, { id: def.id, short: gname }, null);
      gline = `Sono tornato! ${b.text}`;
      gstyle = returning.def.style;
      this.banner(`Rientra ${gname}!`, '#ffd166');
      this.ticker(`${gname}, già eliminato, rientra come ospite!`);
    } else {
      def.name = g.name;
      this.banner('Ospite a sorpresa!', '#ffd166');
      this.ticker(`Entra ${g.name}!`);
    }
    audio.fanfare();
    const guest = new Contestant(this, def, false, DOOR.tx, DOOR.ty);
    guest.isGuest = true;
    guest.sprite.disableInteractive();
    guest.label.setText(gname).setColor('#ffd166');
    guest.customShort = gname;
    guest.container.setAlpha(0);
    this.tweens.add({ targets: guest.container, alpha: 1, duration: 300 });
    // l'ospite viene da te
    const spot = this.freeNear(this.player.pos, guest, 3) ?? { tx: 5, ty: 5 };
    const path = this.grid.path(guest.pos, spot) ?? [];
    guest.walk(path, 120, () => {
      const dur = clamp(1500 + gline.length * 40, 2800, 6000);
      guest.say(gline, dur, 0xfff3c4);
      this.feed(gname, gline.replace(/\*/g, ''), 0xffd166, 3, dur);
      this.later(Math.min(2000, dur * 0.55), () => {
        if (this.over) return;
        const gag = this.gen.custom(gline, `guest:${gname}`, gstyle, 'evento', guest.who, null);
        gag.fresh = this.gen.freshness(gag);
        this.gen.record(gag);
        for (const o of this.alive()) if (dist(o.pos, guest.pos) <= 4.5) this.hit(o, gag, guest, 1, false);
      });
      this.later(dur + 300, () => {
        const back = this.grid.path(guest.pos, DOOR) ?? [];
        guest.walk(back, 120, () => {
          this.tweens.add({ targets: guest.container, alpha: 0, duration: 300, onComplete: () => guest.destroy() });
        });
      });
    });
  }

  evBlackout() {
    this.banner('Blackout!', '#56cfe1');
    audio.whoosh();
    this.feed('Regia', 'Si spengono le luci... nel buio succede di tutto.', 0x56cfe1, 2, 3500);
    this.tweens.add({ targets: this.dark, alpha: 0.88, duration: 250 });
    const noises = shuffle(J.BLACKOUT_NOISES).slice(0, 3);
    noises.forEach((n, i) => {
      this.later(500 + i * 900, () => {
        audio.pop();
        const cx = this.player.container.x + rand(-140, 140);
        const cy = this.player.container.y + rand(-160, 40);
        const t = this.add
          .text(cx, cy, n, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'italic' })
          .setOrigin(0.5)
          .setDepth(15001)
          .setResolution(3);
        this.tweens.add({ targets: t, alpha: 0, delay: 900, duration: 400, onComplete: () => t.destroy() });
      });
    });
    this.later(3600, () => {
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
      def: { id: 'regia', name: 'Regia', look: { species: 'robot' } },
      short: 'La regia',
      isPlayer: false,
      alive: false,
      laughsCaused: 0,
    } as unknown as Contestant;
  }

  evBox() {
    this.banner('Scatola misteriosa!', '#ff70a6');
    audio.fanfare();
    const free = this.allFree().filter((p) => manhattan(p, this.player.pos) >= 3 && manhattan(p, this.player.pos) <= 7);
    const spot = free.length ? pick(free) : pick(this.allFree());
    this.feed('Regia', `È comparsa una scatola misteriosa in ${areaOf(spot.tx).name}! Chi la prende ha una gag fortissima.`, 0xff70a6, 2, 4500);
    this.spawnProp(J.MYSTERY_BOX, spot);
  }

  evCostume() {
    const cands = this.alive().filter((c) => !c.isPlayer && !c.busy && !c.moving && !c.laughing);
    if (!cands.length) return this.evBox();
    const c = pick(cands);
    const cost = pick(J.COSTUMES);
    c.busy = true;
    this.banner('Travestimento!', '#b388eb');
    audio.whoosh();
    this.ticker(`${c.short} esce dalla stanza... cosa starà tramando?`);
    const path = this.grid.path(c.pos, DOOR) ?? [];
    c.walk(path, 130, () => {
      c.hidden = true;
      this.tweens.add({ targets: c.container, alpha: 0, duration: 250 });
      this.later(3500, () => {
        if (this.over || !c.alive) return;
        c.hidden = false;
        c.sprite.setTint(0xffd6f5);
        this.tweens.add({ targets: c.container, alpha: 1, duration: 250 });
        const goal = this.freeNear(this.player.pos, c, 3);
        const p2 = goal ? (this.grid.path(c.pos, goal) ?? []) : [];
        c.walk(p2, 130, () => {
          const text = `*${c.short} rientra vestito da ${cost.what}*: ${cost.line}`;
          const dur = clamp(1500 + text.length * 38, 2800, 6000);
          c.say(text, dur);
          this.feed(c.short, text.replace(/\*/g, ''), 0xb388eb, 3, dur);
          this.later(Math.min(2000, dur * 0.55), () => {
            if (this.over || !c.alive) return;
            const gag = this.gen.custom(text, `cost:${cost.what}`, 'imitatore', 'evento', c.who, null, 30);
            gag.fresh = this.gen.freshness(gag);
            this.gen.record(gag);
            for (const o of this.alive()) if (o !== c && dist(o.pos, c.pos) <= 3.5) this.hit(o, gag, c, 1, false);
          });
          this.later(dur, () => {
            c.busy = false;
            c.sprite.clearTint();
          });
        });
      });
    });
  }

  // ------------------------------------------------------------ fx

  floatText(c: Contestant, text: string, color: string, dy = 0) {
    const x = c.container.x + rand(-8, 8);
    const y = c.container.y - c.headH - 34 + dy;
    const t = this.add
      .text(x, y, text, { fontFamily: FONT, fontSize: '15px', color, fontStyle: 'bold', stroke: '#000000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(25000)
      .setResolution(3);
    this.tweens.add({ targets: t, y: y - 28, alpha: 0, duration: 1300, ease: 'Cubic.Out', onComplete: () => t.destroy() });
  }

  popIcon(c: Contestant, key: string) {
    const t = this.add
      .image(c.container.x + 16, c.container.y - c.headH - 8, key)
      .setOrigin(0.5)
      .setDepth(24000)
      .setScale(0.2);
    this.tweens.add({ targets: t, scale: 0.5, duration: 180, ease: 'Back.Out' });
    this.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 300, onComplete: () => t.destroy() });
  }

  // ------------------------------------------------------------ loop

  update(_time: number, delta: number) {
    if (this.over) return;
    const dt = Math.min(0.1, delta / 1000) * this.speed;
    if (this.spectating) this.spectatorCam(dt);
    this.elapsed += dt;
    this.gen.now = this.elapsed;
    this.playerCd = Math.max(0, this.playerCd - dt);
    // nessuno resta intrappolato (es. sul palco dopo un'esibizione finita male)
    for (const c of this.alive(true)) {
      if (c.seat === this.room.stage && !c.busy && !c.laughing && this.room.stage.by === c && !this.ui?.perform?.active) this.leaveStage(c);
      else if (!c.seat && !c.moving) this.unstick(c);
    }
    this.manualMove();
    audio.tension = this.player.isGuest ? 0.3 : clamp(this.player.meter / 100, 0, 1);
    // pressione: a intervalli regolari qualcuno viene a provarci con te
    if (!this.frozen && this.canTargetPlayer()) {
      this.nextPressure -= dt;
      if (this.nextPressure <= 0) {
        const me = this.player;
        const hunter = this.alive()
          .filter((c) => !c.isPlayer && !c.busy && !c.laughing && !c.moving)
          .sort((a, b) => dist(a.pos, me.pos) - dist(b.pos, me.pos))[0];
        if (hunter) {
          hunter.cooldown = rand(10, 15);
          this.aiAttack(hunter, me);
        }
        this.nextPressure = Math.max(5, rand(11, 16) * this.diff.pressure - this.elapsed / 40);
      }
    }
    if (!this.player.isGuest && this.player.alive && this.player.meter > 70) {
      this.heartT -= dt;
      if (this.heartT <= 0) {
        audio.heartbeat();
        this.heartT = 0.85 - (this.player.meter - 70) / 100;
      }
    }

    // reti di sicurezza: nessuno resta "occupato" per sempre
    if (this.playerPending && !this.player.moving && !this.uiBusy()) {
      this.pendingT += dt;
      if (this.pendingT > 0.8) this.playerPending = false;
    } else this.pendingT = 0;
    for (const c of this.alive(true)) {
      if (c.busy && !c.laughing && !c.hidden) {
        c.busyT += dt;
        if (c.busyT > 16) {
          c.busy = false;
          c.setAlert(false);
        }
      } else c.busyT = 0;
    }
    for (const c of this.alive(true)) {
      if (!c.laughing) c.meter = Math.max(0, c.meter - 1.1 * c.temper.decay * (c.seat ? 2.2 : 1) * dt);
      c.sprite.x = c.meter > 72 && !c.laughing ? rand(-1.2, 1.2) : 0;
      if (!c.isPlayer && !this.frozen) this.aiTick(c, dt);
    }
    this.uiTick -= dt;
    if (this.uiTick <= 0) {
      this.uiTick = 0.2;
      for (const c of this.alive(true)) c.refresh();
      const t = this.currentTarget();
      for (const c of this.alive()) if (!c.isPlayer) c.ring.setVisible(c === t && this.player.alive);
    }

    if (this.player.isGuest && this.player.alive && !this.frozen) {
      this.guestLeft -= dt;
      if (this.guestLeft <= 0) {
        this.player.alive = false;
        this.banner('Tempo scaduto!\nGrazie, ospite', '#ffd166');
        audio.applause(1.5);
        this.player.container.setVisible(false);
        if (this.alive(true).length <= 1) this.later(1800, () => this.crownWinner(this.alive(true)[0]));
        else this.uiEvents.push({ type: 'out', canReenter: false });
      }
    }

    // rete di sicurezza: se per qualsiasi motivo la pausa dei conduttori
    // non si chiude, dopo 7 secondi il gioco riparte comunque
    if (this.frozen) {
      this.frozenFor += dt;
      if (this.frozenFor > 7) {
        console.warn('[dont-crack-up] sblocco forzato della pausa');
        this.frozen = false;
        this.hostBusy = false;
        this.cameras.main.startFollow(this.player.container, true, 0.12, 0.12, 0, 40);
        for (const c of this.cast) if (c.laughing && c.alive) {
          c.laughing = false;
          c.busy = false;
          c.setMood('flat');
          c.meter = Math.min(c.meter, 60);
        }
        if (this.hostQueue.length) this.runHost();
      }
      return;
    }
    this.frozenFor = 0;
    this.nextScene -= dt;
    if (this.nextScene <= 0) {
      this.nextScene = rand(24, 34);
      this.runScene();
    }
    this.nextRegia -= dt;
    if (this.nextRegia <= 0) {
      this.nextRegia = rand(40, 52);
      this.regia();
    }
  }

  /** Guarda la fine della partita da spettatore, accelerata. */
  spectate() {
    if (this.over || this.spectating) return;
    this.spectating = true;
    this.speed = 2.5;
    this.tweens.timeScale = this.speed;
    this.time.timeScale = this.speed;
    this.specT = 0;
    audio.stopSpeech();
    this.banner('Spettatore\nla partita va avanti veloce', '#56cfe1');
  }

  /** Telecamera da spettatore: segue chi è più vicino a ridere. */
  private spectatorCam(dt: number) {
    this.specT -= dt;
    if (this.specT > 0 || this.frozen) return;
    this.specT = 5;
    const hot = this.alive().sort((a, b) => b.meter - a.meter)[0];
    if (hot) this.cameras.main.startFollow(hot.container, true, 0.08, 0.08, 0, 40);
  }

  /** Resta un solo concorrente: i conduttori lo proclamano vincitore. */
  crownWinner(w?: Contestant) {
    if (this.over || this.crowning) return;
    if (!w) return this.endGame();
    this.crowning = true;
    this.frozen = true;
    this.speed = 1;
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;
    audio.stopSpeech();
    const cam = this.cameras.main;
    cam.stopFollow();
    cam.pan(w.container.x, w.container.y - 30, 700, 'Sine.easeInOut');
    cam.zoomTo(ZOOM * 1.3, 700, 'Sine.easeInOut');
    const spot = this.add.graphics().setDepth(14000);
    spot.lineStyle(3000, 0x000000, 0.55);
    spot.strokeCircle(w.container.x, w.container.y - 30, 1500 + 80);
    spot.setAlpha(0);
    this.tweens.add({ targets: spot, alpha: 1, duration: 400 });
    w.setMood('smile');
    this.tweens.add({ targets: w.sprite, y: -12, yoyo: true, repeat: 5, duration: 220, ease: 'Quad.Out' });
    audio.fanfare();
    this.later(400, () => audio.applause(3));
    this.later(900, () => audio.laughTrack(0.6));
    const who = w.isPlayer ? 'TU' : w.short.toUpperCase();
    this.banner(w.isPlayer ? 'HAI VINTO!\nultimo rimasto serio' : `VINCE ${who}!\nultimo rimasto serio`, '#ffd166');
    const line = w.isPlayer
      ? 'Signore e signori, abbiamo un vincitore! Non ha mai ceduto: complimenti, sei l\'ultimo rimasto serio!'
      : `Signore e signori, abbiamo un vincitore! ${w.short} è l'ultimo rimasto serio!`;
    this.feed('Regia', line, 0xffd166, 5, 4500);
    this.later(500, () => audio.speak(line, 1, 1.05));
    // coriandoli sopra il vincitore
    for (let i = 0; i < 40; i++) {
      const col = Phaser.Utils.Array.GetRandom([0xff70a6, 0xffd166, 0x56cfe1, 0x80ed99, 0xb388eb]);
      const p = this.add.rectangle(w.container.x + rand(-120, 120), w.container.y - 220 - rand(0, 80), 4, 8, col).setDepth(14002);
      this.tweens.add({
        targets: p,
        y: w.container.y + rand(-20, 30),
        x: p.x + rand(-30, 30),
        angle: rand(180, 720),
        duration: rand(1400, 2600),
        delay: rand(0, 900),
        ease: 'Quad.In',
      });
    }
    this.later(4800, () => this.endGame(false, w));
  }

  /**
   * Fine partita. Se resta un solo concorrente ha vinto lui; se si chiude
   * prima (byPoints) vince chi ha meno cartellini e la risata più bassa.
   */
  endGame(byPoints = false, winner?: Contestant) {
    if (this.over) return;
    this.over = true;
    this.tweens.timeScale = 1;
    this.time.timeScale = 1;
    audio.stopSpeech();
    const alive = this.alive(true).sort((a, b) => a.warnings - b.warnings || a.meter - b.meter);
    if (winner) {
      const i = alive.indexOf(winner);
      if (i > 0) alive.unshift(...alive.splice(i, 1));
    }
    const order = [...alive, ...this.eliminated.slice().reverse()];
    const rows: RankRow[] = order.map((c) => ({
      name: c.def.name,
      nick: c.def.nick,
      isPlayer: c.isPlayer,
      laughs: c.laughsCaused,
      warnings: c.warnings,
      look: { ...c.def.look },
      out: !alive.includes(c),
    }));
    const hasWinner = alive.length === 1 || byPoints || !!winner;
    const playerWon = hasWinner && order[0] === this.player && !this.player.isGuest && this.player.alive;
    const pos = order.indexOf(this.player) + 1;
    const data: EndData = {
      rows,
      hasWinner,
      byPoints: byPoints && alive.length > 1,
      playerWon,
      pos,
      time: this.elapsed,
      guest: this.reentryUsed,
    };
    this.later(200, () => {
      this.scene.stop('ui');
      this.scene.start('end', data);
    });
  }
}

const STYLE_WORD: Record<Style, string> = {
  demenziale: 'demenziale',
  cinico: 'cinismo',
  fisico: 'comicità fisica',
  imitatore: 'imitazioni',
  surreale: 'surreale',
  parole: 'giochi di parole',
  romanesco: 'romanesco',
  musicale: 'musica',
};
function styleWord(s: Style) {
  return STYLE_WORD[s];
}

const STAGE_LINES: Record<'standup' | 'canzone' | 'mimo', string[]> = {
  standup: [
    '*{A} prende il microfono*: Buonasera! Sapete qual è il colmo per un comico? Restare serio.',
    'Mia nonna dice che sono un fenomeno. Da baraccone, ma un fenomeno.',
    'Grazie, siete un pubblico meraviglioso. Soprattutto quello in fondo che fa finta di niente.',
  ],
  canzone: [
    '♪ Restare serio è la mia missione, ma questa stanza è una prigione ♪',
    '♪ Ridi, ridi, che la vita è un caffè... corretto ♪',
    '♪ E se ridi tu, rido anch\'io... ma prima tu, per favore ♪',
  ],
  mimo: [
    '*{A} mima un uomo chiuso in un ascensore invisibile*',
    '*{A} mima di tirare una fune... e dall\'altra parte c\'è un elefante*',
    '*{A} mima di inciampare sul nulla e finisce in un inchino perfetto*',
  ],
};

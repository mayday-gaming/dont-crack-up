/**
 * Tutto l'audio è sintetizzato al volo con WebAudio: nessun file da scaricare.
 * La voce usa la sintesi vocale del browser (italiano, se disponibile).
 */

export type SoundMode = 0 | 1 | 2; // 0 tutto, 1 senza voce, 2 muto

const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

class GameAudio {
  ctx?: AudioContext;
  private master?: GainNode;
  private music?: GainNode;
  private sfx?: GainNode;
  private noiseBuf?: AudioBuffer;
  private musicTimer?: number;
  private nextBeat = 0;
  private beat = 0;
  private voice?: SpeechSynthesisVoice;
  mode: SoundMode = 0;
  tension = 0; // 0..1: alza un po' il ritmo quando stai per ridere

  constructor() {
    try {
      const m = Number(localStorage.getItem('fs-sound'));
      if (m === 1 || m === 2) this.mode = m;
    } catch {
      /* niente */
    }
  }

  /** Va chiamato da un tocco dell'utente (i browser lo richiedono). */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        this.music = this.ctx.createGain();
        this.music.gain.value = 0.16;
        this.music.connect(this.master);
        this.sfx = this.ctx.createGain();
        this.sfx.gain.value = 0.7;
        this.sfx.connect(this.master);
        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.applyMode();
        this.startMusic();
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      /* audio non disponibile */
    }
    // la sintesi vocale su iOS va "sbloccata" da un tocco
    try {
      if ('speechSynthesis' in window && !this.voice) {
        const pickVoice = () => {
          const vs = speechSynthesis.getVoices();
          this.voice = vs.find((v) => v.lang?.toLowerCase().startsWith('it')) ?? this.voice;
        };
        pickVoice();
        speechSynthesis.onvoiceschanged = pickVoice;
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        speechSynthesis.speak(u);
      }
    } catch {
      /* niente */
    }
  }

  setMode(m: SoundMode) {
    this.mode = m;
    try {
      localStorage.setItem('fs-sound', String(m));
    } catch {
      /* niente */
    }
    if (m !== 0) this.stopSpeech();
    this.applyMode();
  }

  cycleMode(): SoundMode {
    this.setMode(((this.mode + 1) % 3) as SoundMode);
    return this.mode;
  }

  private applyMode() {
    if (!this.master || !this.ctx) return;
    this.master.gain.setTargetAtTime(this.mode === 2 ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  private get ok() {
    return !!this.ctx && !!this.sfx && this.mode !== 2;
  }

  // ------------------------------------------------------------ primitive

  private tone(
    f: number,
    t: number,
    dur: number,
    opt: { type?: OscillatorType; gain?: number; to?: number; dest?: AudioNode; attack?: number; filter?: number; q?: number; vibrato?: number } = {},
  ) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = opt.type ?? 'sine';
    o.frequency.setValueAtTime(f, t);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t + dur);
    if (opt.vibrato) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = 6;
      lg.gain.value = opt.vibrato;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + dur + 0.05);
    }
    const g = ctx.createGain();
    const peak = opt.gain ?? 0.3;
    const a = opt.attack ?? 0.01;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = o;
    if (opt.filter) {
      const bq = ctx.createBiquadFilter();
      bq.type = 'lowpass';
      bq.frequency.value = opt.filter;
      bq.Q.value = opt.q ?? 0.7;
      node.connect(bq);
      node = bq;
    }
    node.connect(g).connect(opt.dest ?? this.sfx!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(t: number, dur: number, opt: { gain?: number; type?: BiquadFilterType; f?: number; q?: number; dest?: AudioNode } = {}) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf!;
    const bq = ctx.createBiquadFilter();
    bq.type = opt.type ?? 'highpass';
    bq.frequency.value = opt.f ?? 6000;
    bq.Q.value = opt.q ?? 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(opt.gain ?? 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bq).connect(g).connect(opt.dest ?? this.sfx!);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.02);
  }

  // ------------------------------------------------------------ musica

  /** Un loop lounge da studio TV: basso, accordi jazz e charleston. */
  private startMusic() {
    const ctx = this.ctx!;
    const chords = [
      [48, [64, 67, 71, 74]], // Cmaj9
      [45, [64, 67, 69, 72]], // Am7
      [50, [65, 69, 72, 76]], // Dm9
      [43, [65, 67, 71, 74]], // G13
    ] as const;
    const melody = [76, null, 79, 77, 76, null, 74, null, 72, null, 74, 76, null, 72, 69, null];
    this.nextBeat = ctx.currentTime + 0.1;
    this.beat = 0;
    const tick = () => {
      if (!this.ctx || !this.music) return;
      const spb = 60 / (104 + this.tension * 24 + (this.boosted ? 36 : 0)) / 2; // ottavi
      while (this.nextBeat < this.ctx.currentTime + 0.4) {
        const t = this.nextBeat;
        const step = this.beat % 32; // 4 battute da 8 ottavi
        const [root, ch] = chords[Math.floor(step / 8)];
        const s8 = step % 8;
        // basso camminante
        if (s8 % 2 === 0) {
          const walk = [0, 7, 12, 7][s8 / 2];
          this.tone(midi(root - 12 + walk), t, spb * 1.8, { type: 'triangle', gain: 0.5, dest: this.music, filter: 600 });
        }
        // accordi in levare
        if (s8 === 3 || s8 === 6) {
          for (const n of ch) this.tone(midi(n - 12), t, spb * 1.6, { type: 'triangle', gain: 0.09, dest: this.music, filter: 1800 });
        }
        // charleston
        this.noise(t, 0.04, { gain: s8 % 2 ? 0.05 : 0.09, f: 8000, dest: this.music });
        if (s8 === 2 || s8 === 6) this.noise(t, 0.12, { gain: 0.06, f: 1500, type: 'bandpass', dest: this.music });
        // melodia leggera ogni tanto
        const mel = melody[this.beat % 16];
        if (mel && this.beat % 64 >= 32) this.tone(midi(mel), t, spb * 1.5, { type: 'sine', gain: 0.12, dest: this.music, vibrato: 3 });
        this.nextBeat += spb;
        this.beat++;
      }
    };
    this.musicTimer = window.setInterval(tick, 100);
  }

  // ------------------------------------------------------------ effetti

  click() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(1200, t, 0.05, { type: 'square', gain: 0.06, filter: 3000 });
  }

  pop() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(500, t, 0.09, { type: 'sine', gain: 0.18, to: 900 });
  }

  /** Una risata sintetica: tanti "ha" che scendono di tono. */
  laugh(pitch = 1, big = true) {
    if (!this.ok) return;
    const ctx = this.ctx!;
    const t0 = ctx.currentTime;
    const n = big ? 7 : 4;
    const base = 210 * pitch;
    this.noise(t0, 0.12, { gain: 0.12, type: 'bandpass', f: 1800, q: 1 });
    for (let i = 0; i < n; i++) {
      const t = t0 + 0.08 + i * (0.13 + Math.random() * 0.03);
      const f = base * (1.2 - i * 0.045) * (0.95 + Math.random() * 0.1);
      for (const [form, g] of [
        [900, 0.32],
        [2300, 0.12],
      ] as const) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 0.82, t + 0.1);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = form;
        bp.Q.value = 2;
        const gg = ctx.createGain();
        gg.gain.setValueAtTime(0.0001, t);
        gg.gain.exponentialRampToValueAtTime(g, t + 0.015);
        gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        o.connect(bp).connect(gg).connect(this.sfx!);
        o.start(t);
        o.stop(t + 0.12);
      }
      this.noise(t, 0.05, { gain: 0.05, type: 'bandpass', f: 2500, q: 1 });
    }
  }

  /** Cartellino giallo. */
  buzzer() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(196, t, 0.18, { type: 'square', gain: 0.16, filter: 1200 });
    this.tone(147, t + 0.2, 0.35, { type: 'square', gain: 0.16, filter: 1200 });
  }

  /** Trombone triste: sei fuori. */
  wahwah() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    const ns = [62, 61, 60, 59];
    ns.forEach((n, i) => {
      const last = i === ns.length - 1;
      this.tone(midi(n - 12), t + i * 0.38, last ? 1.1 : 0.34, {
        type: 'sawtooth',
        gain: 0.22,
        filter: 900,
        q: 4,
        vibrato: last ? 6 : 0,
        attack: 0.04,
      });
    });
  }

  /** Stacchetto dei conduttori. */
  fanfare() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    [60, 64, 67, 72].forEach((n, i) => this.tone(midi(n), t + i * 0.09, 0.22, { type: 'sawtooth', gain: 0.12, filter: 2400 }));
    for (const n of [64, 67, 72]) this.tone(midi(n), t + 0.38, 0.5, { type: 'sawtooth', gain: 0.08, filter: 2400 });
  }

  /** Allarme: stanno provando a farti ridere. */
  alert() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(1320, t, 0.12, { type: 'triangle', gain: 0.18 });
    this.tone(1760, t + 0.14, 0.18, { type: 'triangle', gain: 0.18 });
  }

  ding() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(1568, t, 0.5, { type: 'sine', gain: 0.22 });
    this.tone(2093, t + 0.06, 0.5, { type: 'sine', gain: 0.12 });
  }

  boing() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(180, t, 0.45, { type: 'triangle', gain: 0.3, to: 520, vibrato: 30 });
  }

  whoosh() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.5, { gain: 0.25, type: 'bandpass', f: 800, q: 0.8 });
  }

  /** Applausi del pubblico. */
  applause(sec = 1.6) {
    if (!this.ok) return;
    const t0 = this.ctx!.currentTime;
    for (let i = 0; i < sec * 40; i++) {
      const t = t0 + Math.random() * sec;
      this.noise(t, 0.03 + Math.random() * 0.03, { gain: 0.08 * (1 - (t - t0) / (sec * 1.2)), type: 'bandpass', f: 1500 + Math.random() * 2500, q: 1.2 });
    }
  }

  /** Battito del cuore quando stai per ridere. */
  heartbeat() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(62, t, 0.16, { type: 'sine', gain: 0.55, to: 40 });
    this.tone(58, t + 0.2, 0.14, { type: 'sine', gain: 0.4, to: 38 });
  }

  /** Risatina trattenuta: "pff". */
  chuckle(pitch = 1) {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.09, { gain: 0.14, type: 'bandpass', f: 1400 * pitch, q: 2 });
    this.tone(260 * pitch, t + 0.05, 0.08, { type: 'sawtooth', gain: 0.06, filter: 1200 });
  }

  /** Il pubblico in studio che ride (intensità 0..1). */
  laughTrack(intensity = 0.6) {
    if (!this.ok) return;
    const ctx = this.ctx!;
    const t0 = ctx.currentTime;
    const voices = Math.round(3 + intensity * 6);
    for (let v = 0; v < voices; v++) {
      const base = 150 + Math.random() * 220;
      const start = t0 + Math.random() * 0.25;
      const n = 3 + Math.floor(Math.random() * 4 * intensity + 1);
      for (let i = 0; i < n; i++) {
        const t = start + i * (0.12 + Math.random() * 0.05);
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(base * (1.1 - i * 0.04), t);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 800 + Math.random() * 400;
        bp.Q.value = 1.5;
        const g = ctx.createGain();
        const peak = (0.05 + 0.05 * intensity) * (1 - i / (n + 2));
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        o.connect(bp).connect(g).connect(this.sfx!);
        o.start(t);
        o.stop(t + 0.12);
      }
    }
    this.applause(0.4 + intensity * 0.8);
  }

  /** Qualcuno ti ha preso di mira. */
  uhoh() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(660, t, 0.13, { type: 'triangle', gain: 0.14 });
    this.tone(440, t + 0.15, 0.2, { type: 'triangle', gain: 0.14 });
  }

  /** Ba-dum-tss: battuta sganciata al momento perfetto. */
  rimshot() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(180, t, 0.14, { type: 'sine', gain: 0.5, to: 110 });
    this.tone(120, t + 0.14, 0.18, { type: 'sine', gain: 0.55, to: 70 });
    this.noise(t + 0.3, 0.6, { gain: 0.22, f: 7000 });
  }

  /** Battuta andata a vuoto: grillo nel silenzio. */
  cricket() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    for (let i = 0; i < 3; i++) this.tone(4200, t + i * 0.09, 0.05, { type: 'square', gain: 0.03, filter: 6000 });
    for (let i = 0; i < 3; i++) this.tone(4200, t + 0.5 + i * 0.09, 0.05, { type: 'square', gain: 0.03, filter: 6000 });
  }

  /** Tick del tempo comico. */
  tick(hi = false) {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(hi ? 1800 : 1200, t, 0.04, { type: 'square', gain: 0.05, filter: 4000 });
  }

  /** Gallina o papera di gomma strizzata. */
  squeak() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.tone(900, t, 0.22, { type: 'square', gain: 0.1, to: 1700, filter: 3000, q: 6 });
    this.tone(1500, t + 0.24, 0.3, { type: 'square', gain: 0.08, to: 700, filter: 3000, q: 6 });
  }

  /** Trombetta. */
  honk() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    for (let i = 0; i < 3; i++) this.tone(i === 2 ? 233 : 311, t + i * 0.22, i === 2 ? 0.4 : 0.16, { type: 'sawtooth', gain: 0.16, filter: 1800, q: 3 });
  }

  /** Pentola in testa. */
  clang() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    for (const f of [523, 787, 1243, 1601]) this.tone(f, t, 0.7, { type: 'sine', gain: 0.07 });
    this.noise(t, 0.08, { gain: 0.2, f: 3000 });
  }

  /** Il pianoforte: arpeggio drammatico che finisce in una sigla scema. */
  piano() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    const seq = [57, 60, 64, 69, 72, 76, 81, 79, 76, 72, 67, 72, 76, 79, 84];
    seq.forEach((n, i) => {
      const at = t + i * (i < 7 ? 0.11 : 0.15);
      this.tone(midi(n), at, 0.6, { type: 'triangle', gain: 0.16, filter: 3500 });
      this.tone(midi(n + 12), at, 0.4, { type: 'sine', gain: 0.05 });
    });
  }

  /** Il jukebox accelera la musica per un po'. */
  private boostUntil = 0;
  jukebox() {
    if (!this.ok || !this.ctx) return;
    this.boostUntil = this.ctx.currentTime + 15;
    const t = this.ctx.currentTime;
    [72, 76, 79, 84, 79, 76, 72].forEach((n, i) => this.tone(midi(n), t + i * 0.08, 0.15, { type: 'square', gain: 0.07, filter: 2500 }));
  }

  get boosted() {
    return !!this.ctx && this.ctx.currentTime < this.boostUntil;
  }

  /** Frigo che si apre. */
  fridge() {
    if (!this.ok) return;
    const t = this.ctx!.currentTime;
    this.noise(t, 0.25, { gain: 0.12, type: 'lowpass', f: 600 });
    this.tone(120, t, 0.9, { type: 'sine', gain: 0.08 });
  }

  // ------------------------------------------------------------ voce

  speak(text: string, pitch = 1, rate = 1.05) {
    if (this.mode !== 0) return;
    try {
      if (!('speechSynthesis' in window)) return;
      const clean = text
        .replace(/[*«»♪]/g, ' ')
        .replace(/\p{Extended_Pictographic}/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!clean) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = 'it-IT';
      if (this.voice) u.voice = this.voice;
      u.pitch = Math.max(0.1, Math.min(2, pitch));
      u.rate = rate;
      u.volume = 1;
      // abbassa la musica mentre qualcuno parla
      if (this.music && this.ctx) {
        this.music.gain.setTargetAtTime(0.06, this.ctx.currentTime, 0.1);
        u.onend = () => this.music && this.ctx && this.music.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.3);
      }
      speechSynthesis.speak(u);
    } catch {
      /* niente */
    }
  }

  stopSpeech() {
    try {
      speechSynthesis.cancel();
    } catch {
      /* niente */
    }
    if (this.music && this.ctx) this.music.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.3);
  }

  dispose() {
    if (this.musicTimer) clearInterval(this.musicTimer);
  }
}

export const audio = new GameAudio();

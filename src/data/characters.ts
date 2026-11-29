import { pick, rand, shuffle } from '../util';

export type Style =
  | 'demenziale'
  | 'cinico'
  | 'fisico'
  | 'imitatore'
  | 'surreale'
  | 'parole'
  | 'romanesco'
  | 'musicale';

export const STYLES: Style[] = [
  'demenziale',
  'cinico',
  'fisico',
  'imitatore',
  'surreale',
  'parole',
  'romanesco',
  'musicale',
];

export const STYLE_LABEL: Record<Style, string> = {
  demenziale: 'Demenziale',
  cinico: 'Cinico',
  fisico: 'Fisico',
  imitatore: 'Imitazioni',
  surreale: 'Surreale',
  parole: 'Giochi di parole',
  romanesco: 'Romanesco',
  musicale: 'Musicale',
};

export const STYLE_COLOR: Record<Style, number> = {
  demenziale: 0xf2c14e,
  cinico: 0x8d99ae,
  fisico: 0xef6f6c,
  imitatore: 0xb388eb,
  surreale: 0x56cfe1,
  parole: 0x80ed99,
  romanesco: 0xff9f1c,
  musicale: 0xff70a6,
};

export type Temper = 'timido' | 'esagerato' | 'permaloso' | 'imperturbabile' | 'chiacchierone';

export const TEMPER: Record<
  Temper,
  { label: string; gain: number; decay: number; rate: number; power: number; desc: string }
> = {
  timido: { label: 'Timido', gain: 1.25, decay: 1, rate: 0.7, power: 1, desc: 'ride facilmente, attacca poco' },
  esagerato: { label: 'Esagerato', gain: 1.1, decay: 1, rate: 1.35, power: 1.15, desc: 'non si ferma mai' },
  permaloso: { label: 'Permaloso', gain: 1, decay: 1, rate: 1, power: 1, desc: 'se lo punzecchi, risponde subito' },
  imperturbabile: { label: 'Imperturbabile', gain: 0.8, decay: 1.6, rate: 0.9, power: 1, desc: 'difficilissimo da smuovere' },
  chiacchierone: { label: 'Chiacchierone', gain: 1, decay: 1, rate: 1.3, power: 0.9, desc: 'tante battute, non tutte buone' },
};

export type Species =
  | 'gatto'
  | 'cane'
  | 'orso'
  | 'coniglio'
  | 'rana'
  | 'pinguino'
  | 'gufo'
  | 'polpo'
  | 'robot'
  | 'alieno'
  | 'fantasma'
  | 'fungo'
  | 'dinosauro'
  | 'maiale';

export const SPECIES_LABEL: Record<Species, string> = {
  gatto: 'gatto',
  cane: 'cane',
  orso: 'orso',
  coniglio: 'coniglio',
  rana: 'rana',
  pinguino: 'pinguino',
  gufo: 'gufo',
  polpo: 'polpo',
  robot: 'robot',
  alieno: 'alieno',
  fantasma: 'fantasma',
  fungo: 'fungo',
  dinosauro: 'dinosauro',
  maiale: 'maialino',
};

/** Tono della risata e della voce per specie (1 = normale). */
export const SPECIES_PITCH: Record<Species, number> = {
  gatto: 1.3,
  cane: 1,
  orso: 0.65,
  coniglio: 1.5,
  rana: 1.2,
  pinguino: 1.15,
  gufo: 0.9,
  polpo: 1.1,
  robot: 0.7,
  alieno: 1.6,
  fantasma: 0.8,
  fungo: 1.4,
  dinosauro: 0.7,
  maiale: 1.1,
};

/** Colori plausibili per ogni specie: [colore principale, colore secondario]. */
const SPECIES_COLORS: Record<Species, [number, number][]> = {
  gatto: [[0xf4a261, 0xfff1dc], [0x6c6f7d, 0xd9dbe3], [0x2b2b2b, 0xeeeeee], [0xe9e2d0, 0xffffff]],
  cane: [[0xc68b59, 0xf3dcc0], [0xf2e2c4, 0xffffff], [0x7a5230, 0xd8b48a], [0x3d3d3d, 0xbdbdbd]],
  orso: [[0x8d5a3b, 0xd9a77a], [0xf1ece2, 0xffffff], [0x4a3528, 0xa57c5b]],
  coniglio: [[0xf5f0ea, 0xffffff], [0xbfa48a, 0xf2e6d8], [0x9aa0a8, 0xe2e5ea]],
  rana: [[0x6cc551, 0xd6f5b8], [0x2a9d8f, 0xbdf0e6], [0xb5d33d, 0xf1f9c9]],
  pinguino: [[0x22252e, 0xffffff], [0x1d3557, 0xffffff]],
  gufo: [[0x8b5e3c, 0xe8c9a0], [0x6d6875, 0xd8cfe0], [0xb08968, 0xf0dcc0]],
  polpo: [[0xef6f6c, 0xffc2c0], [0xb388eb, 0xe7d9ff], [0xff9f1c, 0xffe0b0]],
  robot: [[0xa8b2c1, 0x56cfe1], [0xe9c46a, 0xef476f], [0x80a4ed, 0xffd166]],
  alieno: [[0x80ed99, 0xd8ffe0], [0x9b8cff, 0xe0dbff], [0x56cfe1, 0xd2f6fb]],
  fantasma: [[0xf8f8ff, 0xffffff], [0xdff6ff, 0xffffff]],
  fungo: [[0xe63946, 0xfff1e6], [0x8d6e63, 0xfff1e6], [0x4895ef, 0xf6f1e9]],
  dinosauro: [[0x52b788, 0xf4d35e], [0xf28482, 0xffd6a5], [0x6a4c93, 0xffd166]],
  maiale: [[0xffafcc, 0xffc8dd], [0xf6bd9b, 0xffd9c4]],
};

export interface Look {
  species: Species;
  color: number;
  color2: number;
  accessory: number; // 0 nessuno, 1 occhiali, 2 cilindro, 3 cappellino, 4 papillon, 5 cuffie
  height: number; // scala verticale
  costume?: string; // travestimento dall'armadio
}

export interface CharacterDef {
  id: string;
  name: string;
  nick: string;
  gender: 'm' | 'f';
  style: Style;
  weakTo: Style | null;
  strongVs: Style | null;
  temper: Temper;
  tic: string;
  tell: string;
  look: Look;
  iconic: boolean;
  signature: string[];
  /** punti deboli aggiuntivi (il giocatore ne ha più di uno nelle difficoltà alte) */
  weaks?: Style[];
}


const NAMES_M = ['Gigi', 'Tonino', 'Marcello', 'Ezio', 'Renato', 'Fabrizio', 'Sandro', 'Mimmo', 'Pino', 'Claudio', 'Walter', 'Enzo', 'Brando', 'Furio', 'Osvaldo', 'Romolo', 'Nicola', 'Gianni'];
const NAMES_F = ['Loredana', 'Pina', 'Carla', 'Mirella', 'Tiziana', 'Giusy', 'Ornella', 'Simona', 'Dalila', 'Wanda', 'Rita', 'Fiorella', 'Agata', 'Serena', 'Nives', 'Marisa', 'Teresa', 'Lucia'];
const SURNAMES = ['Bracalente', 'Pizzuti', 'Locatelli', 'Fumagalli', 'Scarpetta', 'Melchiorre', 'Tarallo', 'Zampetti', 'Guercio', 'Panzironi', 'Sbrana', 'Cocciolone', 'Ruggeri', 'Mastrangelo', 'Ventresca', 'Carbonetti', 'Spadoni', 'Lombardozzi'];
const NICKS = ['Tornado', 'Polpetta', 'Scintilla', 'Mezzanotte', 'Bombolone', 'Cometa', 'Saetta', 'Crostino', 'Uragano', 'Biscotto', 'Fulmine', 'Mozzarella', 'Zanzara', 'Petardo', 'Bignè', 'Trottola', 'Sottiletta', 'Maritozzo', 'Coriandolo', 'Pistacchio'];
const TICS = ['si gratta il mento', 'fischietta', 'tamburella le dita', 'si sistema il colletto', 'annuisce a tutto', 'si stiracchia', 'conta le mattonelle', 'si annusa la manica', 'si guarda le scarpe', 'sbuffa', 'si liscia i capelli', 'fa schioccare le dita'];
const TELLS = ['le labbra tremano', 'si morde la guancia', 'fissa il soffitto', 'si copre la bocca', 'ha gli occhi lucidi', 'il naso vibra', 'si dondola sul posto', 'trattiene il fiato'];

export const ICONIC: CharacterDef[] = [
  {
    id: 'professore',
    name: 'Nando Serafini',
    nick: 'il Professore',
    gender: 'm',
    style: 'parole',
    weakTo: 'fisico',
    strongVs: 'demenziale',
    temper: 'imperturbabile',
    tic: 'si aggiusta gli occhiali',
    tell: 'gli occhiali si appannano',
    look: { species: 'gufo', color: 0x8b5e3c, color2: 0xe8c9a0, accessory: 1, height: 1.02 },
    iconic: true,
    signature: [
      'Ho aperto un negozio di orologi. Ma gli affari vanno a rilento: lancette.',
      'Il mio dentista è un tipo profondo. Va sempre alla radice.',
      'Sono stato licenziato dalla fabbrica di calendari: mi prendevo troppi giorni.',
      '{T}, lei ride poco. È una questione di... grammatica: le manca il punto esclamativo.',
    ],
  },
  {
    id: 'sora-rosetta',
    name: 'Rosetta Capuano',
    nick: 'la Sora Rosetta',
    gender: 'f',
    style: 'romanesco',
    weakTo: 'surreale',
    strongVs: 'cinico',
    temper: 'esagerato',
    tic: 'si sventola con la mano',
    tell: 'le spalle ballano',
    look: { species: 'gatto', color: 0xf4a261, color2: 0xfff1dc, accessory: 4, height: 0.95 },
    iconic: true,
    signature: [
      'Aò {T}, sei così serio che pari er vigile de piazza Venezia ar primo giorno.',
      'Io a dieta? Sì, la dieta mediterranea: tutto quello che c\'è intorno ar Mediterraneo.',
      'Mi\' marito dice che parlo troppo. Io je rispondo: allora ascolta de meno!',
      'Daje, ride {T}! Che qua dentro se more de serietà.',
    ],
  },
  {
    id: 'mister-gomma',
    name: 'Dario Spina',
    nick: 'Mister Gomma',
    gender: 'm',
    style: 'fisico',
    weakTo: 'parole',
    strongVs: 'imitatore',
    temper: 'chiacchierone',
    tic: 'fa stretching',
    tell: 'la pancia sobbalza',
    look: { species: 'polpo', color: 0xef6f6c, color2: 0xffc2c0, accessory: 3, height: 1.08 },
    iconic: true,
    signature: [
      '*{A} si piega all\'indietro come un ponte e saluta {T} da sotto*',
      '*{A} fa la camminata del robot, poi si scarica a metà stanza*',
      '*{A} si allunga verso {T} con un braccio... poi con l\'altro... poi con una gamba*',
    ],
  },
  {
    id: 'sirena',
    name: 'Ilenia Vox',
    nick: 'la Sirena',
    gender: 'f',
    style: 'musicale',
    weakTo: 'imitatore',
    strongVs: 'surreale',
    temper: 'timido',
    tic: 'canticchia a bocca chiusa',
    tell: 'le scappa una nota acuta',
    look: { species: 'rana', color: 0x6cc551, color2: 0xd6f5b8, accessory: 5, height: 0.97 },
    iconic: true,
    signature: [
      '♪ {T}, non fare quella faaaccia, che sembri una focaaaccia ♪',
      '*{A} canta sottovoce l\'aria della lavatrice in centrifuga*: ♪ vrrrrRRRRrrrrooo ♪',
      '♪ Serio, serio, sempre più serio... finché non scoppi in un desiderio ♪',
    ],
  },
];

function otherStyles(s: Style, n: number): Style[] {
  return shuffle(STYLES.filter((x) => x !== s)).slice(0, n);
}

let genCounter = 0;
const usedNicks = new Set<string>();

export function generateCharacter(usedNames: Set<string>): CharacterDef {
  const gender: 'm' | 'f' = Math.random() < 0.5 ? 'm' : 'f';
  let first = '';
  let full = '';
  for (let i = 0; i < 30; i++) {
    first = pick(gender === 'm' ? NAMES_M : NAMES_F);
    full = `${first} ${pick(SURNAMES)}`;
    if (!usedNames.has(first)) break;
  }
  usedNames.add(first);
  const style = pick(STYLES);
  const [weakTo, strongVs] = otherStyles(style, 2);
  const temper = pick(Object.keys(TEMPER) as Temper[]);
  const look = randomLook();
  return {
    id: `gen-${genCounter++}`,
    name: full,
    nick: `"${uniqueNick()}"`,
    gender,
    style,
    weakTo,
    strongVs,
    temper,
    tic: pick(TICS),
    tell: pick(TELLS),
    look,
    iconic: false,
    signature: [],
  };
}

function uniqueNick(): string {
  const free = NICKS.filter((n) => !usedNicks.has(n));
  if (!free.length) usedNicks.clear();
  const n = pick(free.length ? free : NICKS);
  usedNicks.add(n);
  return n;
}

export function resetNicks() {
  usedNicks.clear();
}

export const SPECIES_LIST = Object.keys(SPECIES_COLORS) as Species[];
export const ACCESSORY_LABEL = ['nessuno', 'occhiali', 'cilindro', 'cappellino', 'papillon', 'cuffie'];

export function speciesPalette(s: Species) {
  return SPECIES_COLORS[s];
}

/** Un aspetto a caso: specie, colori della specie, accessorio. */
export function randomLook(): Look {
  const species = pick(SPECIES_LIST);
  const [color, color2] = pick(SPECIES_COLORS[species]);
  return {
    species,
    color,
    color2,
    accessory: Math.random() < 0.5 ? pick([1, 2, 3, 4, 5]) : 0,
    height: rand(0.92, 1.06),
  };
}

/** I personaggi fissi mantengono nome e carattere, ma cambiano aspetto a ogni partita. */
export function freshIconic(): CharacterDef[] {
  return ICONIC.map((d) => ({ ...d, look: { ...randomLook(), height: d.look.height } }));
}

export const DEFAULT_PLAYER_LOOK: Look = { species: 'pinguino', color: 0x22252e, color2: 0xffffff, accessory: 4, height: 1 };

export function playerDef(name: string, look: Look = DEFAULT_PLAYER_LOOK, nWeak = 1): CharacterDef {
  const picks = shuffle(STYLES).slice(0, nWeak + 1);
  return {
    id: 'player',
    name,
    nick: 'sei tu',
    gender: 'm',
    style: 'demenziale',
    // anche tu hai un punto debole e un'immunità, a caso: li scopri giocando
    weakTo: picks[0],
    weaks: picks.slice(0, nWeak),
    strongVs: picks[nWeak],
    temper: 'permaloso',
    tic: '',
    tell: '',
    look: { ...look, costume: undefined },
    iconic: false,
    signature: [],
  };
}

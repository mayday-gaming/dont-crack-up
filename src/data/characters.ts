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

export interface Look {
  skin: number;
  shirt: number;
  pants: number;
  hair: number; // 0..5
  hairColor: number;
  accessory: number; // 0..5
  height: number; // scale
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
}

const SKINS = [0xf6d5bd, 0xeab894, 0xcf966f, 0xa06d4b, 0x70472f];
const SHIRTS = [0x2a9d8f, 0xe76f51, 0x264653, 0xe9c46a, 0x6a4c93, 0x1982c4, 0x8ac926, 0xff595e, 0xf4a261, 0x3a86ff, 0xd62828, 0x43aa8b, 0xb5179e, 0x577590];
const PANTS = [0x22223b, 0x3d405b, 0x4a4e69, 0x2b2d42, 0x5c4033, 0x1d3557, 0x6b705c];
const HAIR_COLORS = [0x2b1d14, 0x5a3a22, 0xa0662d, 0xd9b36b, 0x8a8a8a, 0xe8e8e8, 0xb33a3a, 0x111111];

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
    look: { skin: SKINS[1], shirt: 0x6b4f3a, pants: 0x3d405b, hair: 0, hairColor: 0x8a8a8a, accessory: 1, height: 1.02 },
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
    look: { skin: SKINS[2], shirt: 0xd62828, pants: 0x22223b, hair: 5, hairColor: 0x2b1d14, accessory: 0, height: 0.95 },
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
    look: { skin: SKINS[0], shirt: 0xffbe0b, pants: 0x1d3557, hair: 2, hairColor: 0xa0662d, accessory: 0, height: 1.08 },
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
    look: { skin: SKINS[3], shirt: 0xb5179e, pants: 0x2b2d42, hair: 3, hairColor: 0xb33a3a, accessory: 5, height: 0.97 },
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
  const hairOpts = gender === 'm' ? [0, 1, 1, 2, 4] : [1, 3, 3, 4, 5];
  const look: Look = {
    skin: pick(SKINS),
    shirt: pick(SHIRTS),
    pants: pick(PANTS),
    hair: pick(hairOpts),
    hairColor: pick(HAIR_COLORS),
    accessory: Math.random() < 0.55 ? pick([1, 2, 3, 4, 5].filter((a) => gender === 'm' || a !== 3)) : 0,
    height: rand(0.92, 1.06),
  };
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

export function playerDef(name: string): CharacterDef {
  return {
    id: 'player',
    name,
    nick: 'sei tu',
    gender: 'm',
    style: 'demenziale',
    weakTo: null,
    strongVs: null,
    temper: 'permaloso',
    tic: '',
    tell: '',
    look: { skin: SKINS[1], shirt: 0x00b4d8, pants: 0x22223b, hair: 1, hairColor: 0x2b1d14, accessory: 0, height: 1 },
    iconic: false,
    signature: [],
  };
}

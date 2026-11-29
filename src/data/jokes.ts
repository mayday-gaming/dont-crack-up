import type { Style } from './characters';

/*
 * Libreria di battute. Tutto è dato: per aggiungere contenuti basta
 * aggiungere righe qui. Segnaposto:
 *   {A} = chi fa la gag   {T} = il bersaglio
 *   {sogg} = un soggetto  {luogo} = un luogo
 */

export const SUBJECTS = [
  'la lavatrice', 'il navigatore', 'mia zia', 'il gatto del vicino', 'il wi-fi',
  'il bidello', 'la suocera', 'il tostapane', 'il piccione di piazza', 'il commercialista',
  'la dieta', "l'amministratore di condominio", 'il professore di latino', 'il parcheggiatore abusivo', 'la sveglia',
  'il cameriere', 'il monopattino', 'lo zio di Frosinone', 'il frigorifero', 'il correttore automatico',
];

export const PLACES = [
  'al supermercato', 'in palestra', 'dal dentista', 'in metro', 'al matrimonio di mio cugino',
  'in fila alla posta', 'a una riunione online', 'in montagna', 'al mare a Ostia', 'in un museo',
  'al pranzo di Natale', 'in ascensore',
];

export const TEMPLATES: Record<Style, string[]> = {
  demenziale: [
    'Ieri {sogg} mi ha chiesto in prestito un calzino. Uno solo. Non ho più dormito.',
    'Sono andato {luogo} vestito da carciofo. Nessuno mi ha detto niente. Questo mi preoccupa.',
    '{T}, ti devo dire una cosa: {sogg} ti saluta. E rivuole indietro la padella.',
    'Ho insegnato a {sogg} a fare la ruota. Adesso non si ferma più.',
    'Ultima ora: {sogg} è stato visto {luogo} mentre ballava il tango con un\'anguria.',
    'Ho chiamato il mio criceto "Wi-Fi". Quando scappa nessuno lo trova più.',
  ],
  cinico: [
    '{T}, la tua faccia seria mi ricorda {sogg}: nessuno ha mai capito a cosa serve.',
    'Ho portato {sogg} {luogo}. Si è divertito più di me. Come sempre.',
    'Essere ottimisti è credere che {sogg} funzioni al primo colpo.',
    'Mi hanno detto di seguire i miei sogni. Così sono tornato a letto.',
    '{luogo} ho visto gente più allegra. Erano le piante finte.',
    'Ho un rapporto sano con {sogg}: ci ignoriamo a vicenda.',
  ],
  fisico: [
    '*{A} inciampa nel nulla, fa tre giravolte e atterra in posa da statua greca*',
    '*{A} mima {sogg} che prova a salire su un autobus in corsa*',
    '*{A} si pettina con una forchetta immaginaria fissando {T} negli occhi*',
    '*{A} cammina come un pinguino {luogo}, con estrema dignità*',
    '*{A} resta incastrato in una porta girevole invisibile*',
    '*{A} fa finta di essere su una nave in tempesta e ondeggia verso {T}*',
  ],
  imitatore: [
    '*{A} imita {sogg} che fa un discorso motivazionale*: «Credi in te stesso! Ah no, scusate, ho sbagliato riunione.»',
    '*{A} fa {sogg} che si è perso*: «Ricalcolo... ricalcolo... ma dove vai?!»',
    '*{A} imita {T} che prova a restare serio*: «...» *e intanto vibra tutto*',
    '*{A} fa {sogg} {luogo}*: «Mi scusi, questa fila è per i sentimenti?»',
    '*{A} imita un telecronista*: «{T} è immobile... immobile... ATTENZIONE, HA SBATTUTO LE PALPEBRE!»',
  ],
  surreale: [
    'Ieri {sogg} mi ha confessato di essere, in realtà, tre piccioni dentro un cappotto.',
    'Il mio pesce rosso ha aperto la partita IVA. Fattura in mangime.',
    'Se chiudi gli occhi {luogo} senti {sogg} che sussurra la lista della spesa.',
    'Ho comprato un\'ombra usata. Ogni tanto va per conto suo.',
    '{T}, lo sapevi che le giraffe non esistono? Sono cavalli molto curiosi.',
    'Stanotte la luna mi ha scritto su WhatsApp. Visualizzato e basta.',
  ],
  parole: [],
  romanesco: [
    'Aò {T}, c\'hai \'na faccia così seria che pare che te devono interrogà.',
    '{sogg} {luogo}? Ma che stamo a fa\', er circo?',
    'Io {luogo} ce so\' annato \'na vorta sola. E me so\' perso. Ner parcheggio.',
    'Daje {T}, ride! Che tanto la vita è come \'na pizza: o te la magni o se fredda.',
    'Mi\' nonna diceva: chi ride se rilassa, chi nun ride paga er conto.',
  ],
  musicale: [
    '♪ Oh {sogg}, mio dolce amore, mi hai rubato il caricatore ♪',
    '♪ {luogo} ti ho incontrata, eri in fila e mi hai fregata ♪',
    '*{A} canta l\'opera lirica della lista della spesa*: ♪ Uova... latteee... detersivooo! ♪',
    '*{A} fa beatbox imitando {sogg}* ♪ tum-cha-tum-blip-ricalcolo ♪',
    '♪ {T}, {T}, non ridere maaai... sennò sono guaaai ♪',
  ],
};

export const ONELINERS: Partial<Record<Style, string[]>> = {
  parole: [
    'Che cosa fa un\'ape in palestra? Zumba!',
    'Perché il libro di matematica è triste? Perché ha troppi problemi.',
    'Come si chiama un dinosauro che dorme? Il dinorUSSO.',
    'Che cosa dice un muro a un altro muro? Ci vediamo all\'angolo.',
    'Qual è il colmo per un orologiaio? Non avere mai tempo.',
    'Qual è il colmo per un giardiniere? Avere problemi da risolvere alla radice.',
    'Ho lavorato in un ristorante di scheletri. Servivo solo ossibuchi.',
    'Ho smesso di fare il fornaio. Non ne avevo più la pasta.',
    'Qual è l\'animale più religioso? La foca monaca.',
    'Qual è il colmo per un astronauta? Non trovare spazio per parcheggiare.',
    'Che cosa fa un cane in un bosco? Il bau-scaiolo.',
    'Sai perché il mare è salato? Perché i pesci non sanno cucinare.',
    'Perché i fantasmi sono pessimi bugiardi? Perché si vede attraverso.',
    'Qual è il colmo per un elettricista? Restare senza parole... e senza corrente.',
    'Che cosa fa una mucca sull\'altalena? Il latte frullato.',
    'Il colmo per un sarto? Perdere il filo del discorso.',
    'Che cosa fa un gatto in banca? Il conto... alla rovescia delle crocchette.',
    'Sai come si chiama un boomerang che non torna? Un bastone.',
    'Il colmo per un fotografo? Non avere mai un momento di sviluppo.',
    'Che cosa fa un pomodoro in sauna? Diventa salsa.',
  ],
  cinico: [
    'Il lunedì è come {sogg}: arriva sempre quando meno te lo aspetti. Cioè ogni lunedì.',
  ],
  demenziale: [
    'Ho venduto il mio aspirapolvere. Raccoglieva solo polvere.',
  ],
};

export const FACES: { text: string; style: Style }[] = [
  { text: '*{A} gonfia le guance come un pesce palla e fissa {T} senza battere ciglio*', style: 'fisico' },
  { text: '*{A} muove le sopracciglia a ritmo di tarantella*', style: 'fisico' },
  { text: '*{A} fa la faccia di chi ha appena visto il conto al ristorante*', style: 'cinico' },
  { text: '*{A} incrocia gli occhi e sorride con un dente solo*', style: 'demenziale' },
  { text: '*{A} fa le orecchie da elefante con le mani e barrisce piano*', style: 'demenziale' },
  { text: '*{A} fa la faccia di un piccione offeso*', style: 'surreale' },
  { text: '*{A} si avvicina lentissimo a {T}, a dieci centimetri, e sbadiglia*', style: 'fisico' },
  { text: '*{A} fa la faccia di uno che ha appena pestato un mattoncino*', style: 'fisico' },
  { text: '*{A} fissa {T} e muove solo il naso, come un coniglio*', style: 'demenziale' },
  { text: '*{A} mima un pesce rosso che giudica le scelte di vita di {T}*', style: 'surreale' },
  { text: '*{A} fa un sorriso enorme e poi lo spegne di colpo, come una lampadina*', style: 'cinico' },
  { text: '*{A} fa la faccia della nonna quando dici che hai già mangiato*', style: 'romanesco' },
];

export const IMITATIONS: { who: string; line: string }[] = [
  { who: 'un navigatore stanco', line: '«Tra cento metri... boh, fai tu.»' },
  { who: 'un cameriere romano', line: '«Er menù? Te dico io cosa te piace.»' },
  { who: 'un professore di latino', line: '«Rosa, rosae... chi si è mangiato la mia rosa?»' },
  { who: 'un influencer', line: '«Ragazzi, oggi vi faccio vedere come respiro. Link in bio.»' },
  { who: 'una segreteria telefonica', line: '«Il numero da lei chiamato è troppo stanco per rispondere.»' },
  { who: 'un allenatore di calcio', line: '«Abbiamo perso, ma abbiamo perso con convinzione.»' },
  { who: 'un meteorologo', line: '«Domani sole, pioggia, neve e forse un\'oca.»' },
  { who: 'una nonna al telefono', line: '«Pronto? PRONTO? Ma è acceso \'sto coso?»' },
  { who: 'un cuoco stellato', line: '«Questo è un uovo. Destrutturato. Cioè rotto.»' },
  { who: 'un robot aspirapolvere', line: '«Bip. Angolo. Bip. Angolo. Bip. Crisi esistenziale.»' },
  { who: 'un venditore al mercato', line: '«Signo\', questo è per te: prezzo speciale, tutto!»' },
  { who: 'un pilota d\'aereo', line: '«Qui il comandante: vi informo che mi sono perso.»' },
  { who: 'un DJ alle quattro del mattino', line: '«Mani in alto! No, non così, c\'è il lampadario.»' },
  { who: 'uno youtuber che apre un pacco', line: '«Sarà... UN PACCO! Incredibile ragazzi!»' },
  { who: 'un vigile urbano', line: '«Lei qui non può parcheggiare. Neanche lì. Neanche esistere, a dire il vero.»' },
  { who: '{T}', line: '«Io? Io non rido mai.» *e poi scoppia a ridere da solo*' },
];

export interface PropDef {
  id: string;
  name: string;
  icon: string;
  style: Style;
  lines: string[];
  special?: boolean;
}

export const PROPS: PropDef[] = [
  { id: 'banana', name: 'banana', icon: '🍌', style: 'fisico', lines: [
    '*{A} usa la banana come telefono*: «Pronto? Sì, è per te, {T}.»',
    '*{A} sbuccia la banana lentissimo, poi la rimette dentro la buccia*',
  ] },
  { id: 'trombetta', name: 'trombetta', icon: '🎺', style: 'musicale', lines: [
    '*{A} suona la trombetta ogni volta che {T} sbatte le palpebre*',
    '*{A} attacca una marcia trionfale con la trombetta... tutta stonata*',
  ] },
  { id: 'gallina', name: 'gallina di gomma', icon: '🐔', style: 'demenziale', lines: [
    '*{A} strizza la gallina di gomma, che lancia un urlo disumano*',
    '*{A} intervista la gallina*: «Signora, cosa pensa di {T}?» *SQUEEEAK*',
  ] },
  { id: 'baffi', name: 'baffi finti', icon: '🥸', style: 'imitatore', lines: [
    '*{A} si mette i baffi finti e fa il detective*: «{T}, lei è in arresto per eccesso di serietà.»',
    '*{A} si attacca i baffi finti al posto delle sopracciglia*',
  ] },
  { id: 'parrucca', name: 'parrucca', icon: '💇', style: 'imitatore', lines: [
    '*{A} indossa la parrucca e diventa una diva anni \'60*: «Darling, sei incantevole... per essere {T}.»',
    '*{A} mette la parrucca al contrario e fa finta di niente*',
  ] },
  { id: 'palloncino', name: 'palloncino', icon: '🎈', style: 'surreale', lines: [
    '*{A} litiga con il palloncino e alla fine gli dà ragione*',
    '*{A} respira l\'elio del palloncino*: «Sono una persona molto seria.» *(voce da topolino)*',
  ] },
  { id: 'carta', name: 'rotolo di carta', icon: '🧻', style: 'fisico', lines: [
    '*{A} si avvolge nel rotolo di carta e diventa una mummia offesa*',
    '*{A} srotola la carta come una pergamena*: «Editto reale: {T} deve ridere entro stasera.»',
  ] },
  { id: 'spaghetti', name: 'spaghetti', icon: '🍝', style: 'romanesco', lines: [
    '*{A} spezza gli spaghetti a metà davanti a tutti*... *un brivido percorre la stanza*',
    '*{A} si mette gli spaghetti in testa*: «Aò, sto bene così? Me dona?»',
  ] },
  { id: 'occhiali', name: 'occhialoni', icon: '👓', style: 'cinico', lines: [
    '*{A} indossa gli occhialoni e studia {T} come un reperto archeologico*',
    '*{A} guarda il pavimento con gli occhialoni*: «Interessante. Un pavimento.»',
  ] },
  { id: 'pentola', name: 'pentola', icon: '🍲', style: 'musicale', lines: [
    '*{A} si mette la pentola in testa*: «Elmo da cavaliere. Chi mi sfida?»',
    '*{A} suona la pentola come una batteria e urla*: «Grazie Frosinone!»',
  ] },
  { id: 'ananas', name: 'ananas', icon: '🍍', style: 'surreale', lines: [
    '*{A} presenta l\'ananas come il suo avvocato*: «Il mio cliente non ha niente da dire.»',
    '*{A} culla l\'ananas come un neonato e gli canta la ninna nanna*',
  ] },
  { id: 'papera', name: 'papera di gomma', icon: '🦆', style: 'demenziale', lines: [
    '*{A} doppia la papera di gomma*: «Quack. Cioè, buonasera a tutti.»',
    '*{A} mette la papera sulla testa di {T} e la saluta come una vecchia amica*',
  ] },
];

export const MYSTERY_BOX: PropDef = {
  id: 'mistero',
  name: 'scatola misteriosa',
  icon: '🎁',
  style: 'surreale',
  special: true,
  lines: [
    '*{A} apre la scatola misteriosa: dentro c\'è un\'altra scatola. E dentro... una foto di {T} da piccolo*',
    '*{A} apre la scatola misteriosa ed esce un pupazzo a molla che urla il nome di {T}*',
    '*{A} apre la scatola misteriosa: c\'è solo un biglietto con scritto "ridi"*',
  ],
};

export interface SceneDef {
  title: string;
  lines: { who: 'A' | 'B'; text: string }[];
  style: Style;
}

export const SCENES: SceneDef[] = [
  { title: 'Il dentista', style: 'demenziale', lines: [
    { who: 'A', text: 'Apra bene la bocca, {B}.' },
    { who: 'B', text: 'Aaaah.' },
    { who: 'A', text: 'Di più.' },
    { who: 'B', text: 'AAAAAAAH.' },
    { who: 'A', text: 'Perfetto, può chiudere. Volevo solo vedere se ci stava un\'anguria.' },
  ] },
  { title: 'La telefonata', style: 'imitatore', lines: [
    { who: 'A', text: '*{A} risponde a un telefono immaginario*: Pronto? Sì, è qui. {B}, è tua madre.' },
    { who: 'B', text: '*{B} prende il telefono*: Ciao mà... sì... no... sì, ho mangiato.' },
    { who: 'A', text: '*{A} sussurra a tutti*: Dice che non è vero.' },
  ] },
  { title: 'Il lento', style: 'fisico', lines: [
    { who: 'A', text: '*{A} invita {B} a ballare un lento*' },
    { who: 'B', text: '*{B} accetta con estrema serietà*' },
    { who: 'A', text: '*{A} guida il ballo come un camion in retromarcia*: Bip... bip... bip...' },
  ] },
  { title: 'Il quiz', style: 'parole', lines: [
    { who: 'A', text: 'Domanda da un milione, {B}: quante zampe ha un ragno?' },
    { who: 'B', text: 'Otto.' },
    { who: 'A', text: 'Sbagliato! Questo ne ha sette. Si è dimesso da una gamba.' },
  ] },
  { title: 'Il mago', style: 'surreale', lines: [
    { who: 'A', text: 'Signore e signori, ora farò sparire {B}!' },
    { who: 'B', text: '*{B} si copre gli occhi con le mani*' },
    { who: 'A', text: 'Fatto. Non c\'è più. Applausi.' },
    { who: 'B', text: 'Guarda che sono ancora qui.' },
    { who: 'A', text: 'Io non ti vedo, quindi non conta.' },
  ] },
  { title: 'Er ristorante', style: 'romanesco', lines: [
    { who: 'A', text: 'Cameriere! C\'è una mosca nella minestra!' },
    { who: 'B', text: 'Aò, nun alluccà, sennò la vonno tutti.' },
  ] },
  { title: 'Il telegiornale', style: 'imitatore', lines: [
    { who: 'A', text: '*{A} fa il conduttore*: Buonasera. Notizia del giorno: {B} sta per ridere.' },
    { who: 'B', text: '*{B} si gira con una faccia di marmo*' },
    { who: 'A', text: 'Ci colleghiamo con il nostro inviato. {B}?' },
    { who: 'B', text: 'Sì, qui la situazione è... *pfff*... sotto controllo.' },
  ] },
  { title: 'Lo specchio', style: 'fisico', lines: [
    { who: 'A', text: '*{A} si mette davanti a {B} e copia ogni suo movimento*' },
    { who: 'B', text: '*{B} alza un braccio*' },
    { who: 'A', text: '*{A} alza un braccio... poi una gamba... poi l\'altra, e crolla*' },
  ] },
];

export const GUESTS: { name: string; line: string; style: Style }[] = [
  { name: 'il Mago Silvano', line: '«Prendete una carta! No, non quella. Nemmeno quella. Ma che carte prendete?»', style: 'surreale' },
  { name: 'Nonna Peppina', line: '«Avete mangiato? No? Vi ho portato le lasagne. Sono nella borsa. Senza contenitore.»', style: 'romanesco' },
  { name: 'un mimo francese', line: '*mima di essere chiuso in una scatola, poi di non trovare il wi-fi dentro la scatola*', style: 'fisico' },
  { name: 'il Tenore di Ciampino', line: '♪ Vincerooooò... il parcheggio sotto casaaaa ♪', style: 'musicale' },
];

export const COSTUMES: { what: string; line: string }[] = [
  { what: 'ballerina classica', line: '«Il lago dei cigni... versione laghetto dell\'EUR.»' },
  { what: 'astronauta', line: '«Houston, abbiamo un problema: qui nessuno ride.»' },
  { what: 'cavaliere medievale', line: '«Chi osa restare serio al cospetto del mio cavallo?» *(non ha un cavallo)*' },
  { what: 'gelataio', line: '«Gusti di oggi: crema, pistacchio e imbarazzo.»' },
];

export const BLACKOUT_NOISES = [
  '*si sente una pernacchia*',
  '*qualcuno inciampa su un pouf*',
  '*una risatina soffocata*',
  '*SQUEEEAK*',
  '«chi mi ha toccato il naso?»',
  '*rumore di patatine*',
];

export const LAUGHS = ['AHAHAHAH!', 'PFFFAHAHA!', 'IHIHIHIH!', 'AHAHA no basta!', 'HAHAHAHA!', 'BWAHAHAH!'];
export const HOLD_LINES = ['...', '*fissa il vuoto*', '*conta fino a dieci*', '*pensa alle tasse*'];

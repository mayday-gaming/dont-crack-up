import type { Mode } from './ui/Resist';

/** Livelli di difficoltà: quanto ti cercano, quanto costa resistere, quanti punti deboli hai. */
export interface Difficulty {
  name: string;
  grace: number; // secondi iniziali tranquilli
  pressure: number; // moltiplicatore dell'intervallo tra un attacco "garantito" e l'altro
  weight: number; // quanto gli avversari preferiscono te
  hurt: number; // moltiplicatore della risata che subisci
  lastChance: number; // secondi tra un'ultima possibilità e l'altra
  weakCount: number; // quanti punti deboli hai
  sev: number; // difficoltà aggiunta alle prove
  modes: Mode[]; // prove possibili quando ti attaccano
}

export const DIFFICULTIES: Difficulty[] = [
  { name: 'Facile', grace: 20, pressure: 1.4, weight: 1.6, hurt: 0.8, lastChance: 40, weakCount: 1, sev: 0, modes: ['lancetta', 'respiro', 'pensieri', 'conti'] },
  { name: 'Normale', grace: 12, pressure: 1, weight: 2.4, hurt: 1, lastChance: 60, weakCount: 2, sev: 0.15, modes: ['lancetta', 'respiro', 'pensieri', 'conti', 'morso', 'sequenza'] },
  { name: 'Difficile', grace: 8, pressure: 0.7, weight: 3.2, hurt: 1.25, lastChance: 90, weakCount: 3, sev: 0.32, modes: ['lancetta', 'respiro', 'pensieri', 'conti', 'morso', 'sequenza'] },
];

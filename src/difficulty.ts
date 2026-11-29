/** Livelli di difficoltà: quanto ti cercano e quanto costa resistere. */
export interface Difficulty {
  name: string;
  grace: number; // secondi iniziali tranquilli
  pressure: number; // moltiplicatore dell'intervallo tra un attacco "garantito" e l'altro
  weight: number; // quanto gli avversari preferiscono te
  hurt: number; // moltiplicatore della risata che subisci
  lastChance: number; // secondi tra un'ultima possibilità e l'altra
}

export const DIFFICULTIES: Difficulty[] = [
  { name: 'Facile', grace: 20, pressure: 1.4, weight: 1.6, hurt: 0.8, lastChance: 40 },
  { name: 'Normale', grace: 12, pressure: 1, weight: 2.4, hurt: 1, lastChance: 60 },
  { name: 'Difficile', grace: 8, pressure: 0.7, weight: 3.2, hurt: 1.25, lastChance: 90 },
];

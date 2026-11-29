export type UiEvent =
  | { type: 'feed'; who: string; text: string; color: number; prio: number; ms: number }
  | { type: 'ticker'; text: string }
  | { type: 'banner'; text: string; color: string }
  | { type: 'out'; canReenter: boolean };

export type ActionId = 's0' | 's1' | 's2' | 'faccia' | 'imitazione' | 'sguardo' | 'extra';

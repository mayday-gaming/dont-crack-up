import type Phaser from 'phaser';

/** Layout verticale pensato per il telefono. Coordinate logiche 540×960, rese a 2× per testi nitidi. */
export const DPR = 2;
export const W = 540;
export const H = 960;
export const TOP = 84; // barra in alto (due righe)
export const VIEW_H = 500; // finestra sulla stanza
export const PANEL_Y = TOP + VIEW_H; // pannello sottotitoli + pulsanti

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
export const FONT_BOLD = '"Arial Black", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

/** Fa sì che la scena disegni in coordinate logiche 540×960 su una tela 2×. */
export function hiDpi(scene: Phaser.Scene) {
  scene.cameras.main.setZoom(DPR).centerOn(W / 2, H / 2);
}

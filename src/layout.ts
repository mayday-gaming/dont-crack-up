import type Phaser from 'phaser';

/**
 * Due impaginazioni, scelte all'avvio in base alla finestra:
 * - verticale (telefono): una colonna 540×960 con la stanza in mezzo;
 * - larga (browser desktop): la stanza occupa tutta la parte sinistra e la
 *   colonna dei comandi (540×960) sta a destra.
 * Tutto è in coordinate logiche, reso a 2× per testi nitidi.
 */
export const DPR = 2;
export const W = 540; // larghezza della colonna dei comandi
export const H = 960;
export const TOP = 84; // barra in alto (due righe)
export const VIEW_H = 500; // finestra sulla stanza (solo verticale)
export const PANEL_Y = TOP + VIEW_H; // pannello sottotitoli + pulsanti

function pickWide() {
  if (typeof window === 'undefined') return false;
  const q = new URLSearchParams(window.location.search).get('layout');
  if (q === 'wide') return true;
  if (q === 'tall') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  return w / h > 1.2 && w >= 820;
}

/** true nel browser desktop: stanza a sinistra, comandi a destra. */
export const WIDE = pickWide();

/** Larghezza logica dello schermo. */
export const SW = WIDE
  ? Math.round(Math.min(1800, Math.max(1240, (H * window.innerWidth) / window.innerHeight)))
  : W;

/** Dove inizia la colonna dei comandi sullo schermo. */
export const OX = SW - W;

/** Verbo per i minigiochi: tocco sul telefono, SPAZIO o clic sul desktop. */
export const TAP = WIDE ? 'Premi SPAZIO' : 'Tocca';

/** Finestra sulla stanza, in coordinate dello schermo. */
export const VIEW = WIDE ? { x: 0, y: 0, w: OX, h: H } : { x: 0, y: TOP, w: W, h: VIEW_H };

/** Zoom della stanza: in largo si vede un po' di più della stanza, ma più grande. */
export const ZOOM = WIDE ? DPR * Math.min(1.5, H / 680) : DPR;

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
export const FONT_BOLD = '"Arial Black", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

/**
 * La scena disegna in coordinate logiche 540×960 su una tela 2×.
 * `colX` è dove deve cadere la x=0 della scena sullo schermo:
 * al centro per menu e risultati, a destra per i comandi di gioco.
 */
export function hiDpi(scene: Phaser.Scene, colX = (SW - W) / 2) {
  scene.cameras.main.setZoom(DPR).centerOn(SW / 2 - colX, H / 2);
}

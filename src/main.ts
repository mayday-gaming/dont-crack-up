import Phaser from 'phaser';
import { DPR, H, SW, WIDE } from './layout';
import { EndScene } from './scenes/EndScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { UIScene } from './scenes/UIScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  // tela 2× per testi nitidi sui telefoni; le scene ragionano in 540×960
  width: SW * DPR,
  height: H * DPR,
  backgroundColor: '#120e18',
  dom: { createContainer: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 2 },
  fps: { smoothStep: false },
  scene: [MenuScene, GameScene, UIScene, EndScene],
});

(window as unknown as { game: Phaser.Game }).game = game;

// Se la finestra cambia forma (es. telefono ruotato, finestra ridimensionata)
// e si è ancora nel menu, ricarica con l'impaginazione giusta.
let rt = 0;
window.addEventListener('resize', () => {
  clearTimeout(rt);
  rt = window.setTimeout(() => {
    const wide = window.innerWidth / window.innerHeight > 1.2 && window.innerWidth >= 820;
    const forced = new URLSearchParams(window.location.search).get('layout');
    if (forced || wide === WIDE) return;
    if (game.scene.isActive('menu')) window.location.reload();
  }, 400);
});

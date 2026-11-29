import Phaser from 'phaser';
import { DPR, H, W } from './layout';
import { EndScene } from './scenes/EndScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { UIScene } from './scenes/UIScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  // tela 2× per testi nitidi sui telefoni; le scene ragionano in 540×960
  width: W * DPR,
  height: H * DPR,
  backgroundColor: '#120e18',
  dom: { createContainer: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 2 },
  fps: { smoothStep: false },
  scene: [MenuScene, GameScene, UIScene, EndScene],
});

(window as unknown as { game: Phaser.Game }).game = game;

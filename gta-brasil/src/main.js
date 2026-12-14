import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene.js';
import { PreloadScene } from './scenes/PreloadScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { CharacterSelectScene } from './scenes/CharacterSelectScene.js';
import { WorldScene } from './scenes/WorldScene.js';
import { InteriorScene } from './scenes/InteriorScene.js';
import { UIScene } from './scenes/UIScene.js';
import { PauseScene } from './scenes/PauseScene.js';
import { InventoryScene } from './scenes/InventoryScene.js';
import { ShopScene } from './scenes/ShopScene.js';
import { SaveLoadScene } from './scenes/SaveLoadScene.js';
import { SettingsScene } from './scenes/SettingsScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#0d0f14',
  pixelArt: true,
  roundPixels: false,
  scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
  input: { activePointers: 4 },
  fps: { target: 60 },
  scene: [BootScene, PreloadScene, MenuScene, CharacterSelectScene, WorldScene, InteriorScene, UIScene, PauseScene, InventoryScene, ShopScene, SaveLoadScene, SettingsScene],
};

const game = new Phaser.Game(config);
window.__GAME__ = game; // útil para depuração e testes automatizados

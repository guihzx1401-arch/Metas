import Phaser from 'phaser';
import { overlayBase, closeOverlay } from './overlay.js';
import { button, keyboardMenu, text } from '../ui/widgets.js';
import { State } from '../systems/GameState.js';
import { AudioManager } from '../audio/AudioManager.js';
import { COLORS } from '../config/constants.js';

export class PauseScene extends Phaser.Scene {
  constructor() { super('Pause'); }
  init(d) { this.fromKey = d.from; }
  create() {
    const o = overlayBase(this, 'PAUSA', 360, 470);
    const st = State.get();
    text(this, o.cx, o.y + 54, `${st.player.name} · ${st.zone || ''}`, 13, COLORS.muted).setOrigin(0.5, 0);
    const items = [
      ['Continuar', () => closeOverlay(this)],
      ['Inventário', () => this.swap('Inventory')],
      ['Salvar jogo', () => this.swap('SaveLoad', { mode: 'save' }), this.fromKey === 'World'],
      ['Carregar jogo', () => this.swap('SaveLoad', { mode: 'load' })],
      ['Configurações', () => this.swap('Settings')],
      ['Sair para o menu', () => this.toMenu()],
    ];
    const btns = items.map(([l, fn, en], i) => button(this, o.cx, o.y + 110 + i * 56, 260, 44, l, fn, { enabled: en !== false, primary: i === 0 }));
    if (this.fromKey !== 'World') text(this, o.cx, o.y + o.h - 26, 'Para salvar, durma em uma cama ou saia para a rua.', 12, COLORS.muted).setOrigin(0.5);
    keyboardMenu(this, btns, () => closeOverlay(this));
  }
  swap(key, data = {}) {
    this.scene.stop();
    this.scene.launch(key, { ...data, from: this.fromKey });
    this.scene.bringToTop(key);
  }
  toMenu() {
    AudioManager.stopMusic();
    AudioManager.stopAmbience();
    for (const k of ['Interior', 'World', 'UI']) if (this.scene.isActive(k) || this.scene.isPaused(k) || this.scene.isSleeping(k)) this.scene.stop(k);
    this.scene.stop();
    this.scene.start('Menu');
  }
}

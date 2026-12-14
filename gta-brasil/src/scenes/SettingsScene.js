import Phaser from 'phaser';
import { overlayBase, closeOverlay } from './overlay.js';
import { button, text } from '../ui/widgets.js';
import { Settings } from '../systems/Settings.js';
import { AudioManager } from '../audio/AudioManager.js';
import { COLORS } from '../config/constants.js';

const ROWS = [
  ['master', 'Volume geral', 'vol'], ['music', 'Música', 'vol'], ['sfx', 'Efeitos sonoros', 'vol'],
  ['zoom', 'Zoom da câmera', [1.5, 2, 2.5, 3]], ['mobile', 'Controles de toque', ['auto', 'on', 'off']], ['showFps', 'Mostrar FPS', [false, true]],
];
const LABEL = { auto: 'Automático', on: 'Ligado', off: 'Desligado', true: 'Sim', false: 'Não' };

export class SettingsScene extends Phaser.Scene {
  constructor() { super('Settings'); }
  init(d) { this.fromKey = d.from; }
  create() {
    const o = overlayBase(this, 'CONFIGURAÇÕES', 480, 470);
    this.vals = {};
    ROWS.forEach(([key, label, kind], i) => {
      const y = o.y + 86 + i * 56;
      text(this, o.x + 30, y - 9, label, 16, COLORS.text);
      const vt = text(this, o.x + o.w - 110, y - 10, '', 16, '#f2c230', { fontStyle: 'bold' }).setOrigin(0.5, 0);
      this.vals[key] = vt;
      const step = (d) => {
        if (kind === 'vol') Settings.set(key, Math.round(Math.max(0, Math.min(1, Settings.get(key) + d * 0.1)) * 10) / 10);
        else { const i2 = kind.indexOf(Settings.get(key)); Settings.set(key, kind[(i2 + d + kind.length) % kind.length]); }
        AudioManager.play('click');
        this.refresh();
      };
      button(this, o.x + o.w - 180, y, 36, 32, '<', () => step(-1), { size: 16 });
      button(this, o.x + o.w - 40, y, 36, 32, '>', () => step(1), { size: 16 });
    });
    button(this, o.cx, o.y + o.h - 40, 200, 44, 'Voltar', () => closeOverlay(this), { primary: true });
    this.input.keyboard.on('keydown-ESC', () => closeOverlay(this));
    this.refresh();
  }
  refresh() {
    for (const [key, , kind] of ROWS) {
      const v = Settings.get(key);
      this.vals[key].setText(kind === 'vol' ? `${Math.round(v * 100)}%` : key === 'zoom' ? `${v}x` : LABEL[v] ?? String(v));
    }
  }
}

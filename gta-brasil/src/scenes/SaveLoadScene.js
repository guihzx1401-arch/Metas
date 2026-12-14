// Tela de salvamento/carregamento com 3 espaços manuais + salvamento automático.
import Phaser from 'phaser';
import { overlayBase, closeOverlay } from './overlay.js';
import { button, text, fmtMoney, listNav } from '../ui/widgets.js';
import { SaveSystem, SLOTS } from '../systems/SaveSystem.js';
import { GameState, State } from '../systems/GameState.js';
import { AudioManager } from '../audio/AudioManager.js';
import { COLORS } from '../config/constants.js';

const SLOT_NAME = { slot1: 'Espaço 1', slot2: 'Espaço 2', slot3: 'Espaço 3', auto: 'Automático' };

export class SaveLoadScene extends Phaser.Scene {
  constructor() { super('SaveLoad'); }
  init(d) { this.fromKey = d.from; this.mode = d.mode || 'load'; this.title = d.title; }
  async create() {
    const o = overlayBase(this, this.title || (this.mode === 'save' ? 'SALVAR JOGO' : 'CARREGAR JOGO'), 560, 480);
    this.o = o;
    this.status = text(this, o.cx, o.y + o.h - 86, '', 14, '#7fe0a6').setOrigin(0.5);
    button(this, o.cx, o.y + o.h - 40, 200, 44, 'Voltar', () => closeOverlay(this), { primary: true });
    this.input.keyboard.on('keydown-ESC', () => closeOverlay(this));
    this.rows = this.add.container(0, 0);
    this.nav = listNav(this);
    await this.list();
  }
  async list() {
    const o = this.o;
    const saves = await SaveSystem.list();
    if (!this.sys.isActive()) return;  // a cena pode ter sido fechada durante a leitura
    this.rows.removeAll(true);
    const slots = this.mode === 'save' ? SLOTS.filter((s) => s !== 'auto') : SLOTS;
    const btns = [];
    slots.forEach((slot, i) => {
      const s = saves[slot];
      const y = o.y + 80 + i * 74;
      const g = this.add.graphics();
      g.fillStyle(0x1c2230, 1); g.fillRoundedRect(o.x + 20, y, o.w - 40, 64, 8);
      const t1 = text(this, o.x + 36, y + 10, SLOT_NAME[slot], 16, '#f2c230', { fontStyle: 'bold' });
      const info = s
        ? `${s.player.name} · ${s.location || 'Vale Sombrio'} · ${fmtMoney(s.player.money)}\n${new Date(s.savedAt).toLocaleString('pt-BR')} · ${Math.floor((s.stats?.playtime || 0) / 60)} min jogados`
        : 'Vazio';
      const t2 = text(this, o.x + 36, y + 30, info, 12, COLORS.muted);
      const can = this.mode === 'save' ? true : !!s;
      const b = button(this, o.x + o.w - 90, y + 32, 120, 40, this.mode === 'save' ? (s ? 'Sobrescrever' : 'Salvar') : 'Carregar', () => this.choose(slot, s), { enabled: can, size: 14, primary: true });
      this.rows.add([g, t1, t2, b]);
      btns.push(b);
    });
    // a seleção começa no primeiro botão disponível (no modo carregar: primeiro espaço com jogo)
    this.nav.set(btns, Math.max(0, btns.findIndex((b) => b.isEnabled())));
  }
  async choose(slot, s) {
    if (this.mode === 'save') {
      const world = this.scene.get('World');
      if (!world || !world.saveTo) return;
      await world.saveTo(slot);
      AudioManager.play('buy');
      this.status.setText(`Jogo salvo em: ${SLOT_NAME[slot]}`);
      await this.list();
      return;
    }
    if (!s) return;
    State.set(new GameState(s));
    AudioManager.stopMusic();
    AudioManager.stopAmbience();
    for (const k of ['Interior', 'World', 'UI', 'Menu']) if (this.scene.isActive(k) || this.scene.isPaused(k) || this.scene.isSleeping(k)) this.scene.stop(k);
    this.scene.stop();
    this.scene.start('World');
  }
}

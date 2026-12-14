// Menu inicial com a cidade de Vale Sombrio ao fundo (câmera em panorâmica lenta).
import Phaser from 'phaser';
import { loadTiledMap } from '../world/MapLoader.js';
import { Iso } from '../world/IsoMath.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { GameState, State } from '../systems/GameState.js';
import { AudioManager } from '../audio/AudioManager.js';
import { button, text, panel, keyboardMenu } from '../ui/widgets.js';
import { FONT, GAME_TITLE, GAME_VERSION, COLORS } from '../config/constants.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }
  create() {
    // fundo: o próprio mapa
    const w = loadTiledMap(this, 'map_vale_sombrio');
    const cam = this.cameras.main;
    cam.setZoom(1.6).setRoundPixels(true);
    this.panT = 0;
    this.path = [[66 * 32, 52 * 32], [100 * 32, 62 * 32], [100 * 32, 96 * 32], [62 * 32, 100 * 32]];
    this.bgWorld = w;

    const ui = this.add.container(0, 0).setScrollFactor(0);
    this.uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    cam.ignore(ui);
    this.uiCam.ignore(this.children.list.filter((c) => c !== ui));
    this.ui = ui;
    this.build();
    this.scale.on('resize', this.onResize, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.onResize, this));
    AudioManager.startMusic('menu');
    // navegadores exigem um gesto do usuário para liberar o áudio
    this.input.once('pointerdown', () => { if (this.sound.context?.state === 'suspended') this.sound.context.resume(); });
  }
  onResize() { this.uiCam.setSize(this.scale.width, this.scale.height); this.ui.removeAll(true); this.build(); }

  async build() {
    const { width, height } = this.scale;
    const ui = this.ui;
    const shade = this.add.graphics();
    shade.fillGradientStyle(0x0d0f14, 0x0d0f14, 0x0d0f14, 0x0d0f14, 0.92, 0.2, 0.92, 0.2);
    shade.fillRect(0, 0, Math.min(560, width * 0.6), height);
    ui.add(shade);
    const x = Math.min(280, width * 0.3);
    const title = text(this, x, height * 0.17, GAME_TITLE, Math.min(72, width / 9), '#f2c230', { fontStyle: 'bold' }).setOrigin(0.5).setStroke('#1d5c35', 10);
    const sub = text(this, x, height * 0.17 + 56, 'VALE SOMBRIO', 22, '#e8e6df', { fontStyle: 'bold' }).setOrigin(0.5);
    sub.setLetterSpacing?.(6);
    ui.add([title, sub]);
    const latest = await SaveSystem.latest();
    const y0 = height * 0.38;
    const items = [
      ['Continuar', () => this.continueGame(latest), !!latest],
      ['Novo jogo', () => this.scene.start('CharacterSelect'), true],
      ['Carregar', () => this.openOverlay('SaveLoad', { mode: 'load' }), true],
      ['Configurações', () => this.openOverlay('Settings'), true],
      ['Controles', () => this.showControls(), true],
    ];
    const btns = items.map(([label, fn, en], i) => button(this, x, y0 + i * 58, 260, 46, label, fn, { enabled: en, primary: i === (latest ? 0 : 1) }));
    ui.add(btns);
    if (latest) {
      const d = new Date(latest.savedAt);
      ui.add(text(this, x, y0 + items.length * 58 - 8, `${latest.player.name} · ${latest.location || 'Vale Sombrio'} · ${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`, 11, COLORS.muted).setOrigin(0.5, 0));
    } else ui.add(text(this, x, y0 + items.length * 58 - 8, 'Nenhum jogo salvo', 11, COLORS.muted).setOrigin(0.5, 0));
    ui.add(text(this, 14, height - 24, `v${GAME_VERSION} · protótipo jogável`, 12, COLORS.muted));
    this.cameras.main.ignore(ui.list);
    this.menu = keyboardMenu(this, btns);
  }

  continueGame(save) {
    if (!save) return;
    State.set(new GameState(save));
    AudioManager.stopMusic();
    this.scene.start('World');
  }
  openOverlay(key, data = {}) {
    this.scene.pause();
    this.scene.launch(key, { ...data, from: 'Menu' });
    this.scene.bringToTop(key);
  }
  showControls() {
    const { width, height } = this.scale;
    const c = this.add.container(0, 0);
    const bg = this.add.rectangle(0, 0, width, height, 0x000000, 0.6).setOrigin(0).setInteractive();
    const pw = Math.min(560, width - 30), ph = 420;
    const px = (width - pw) / 2, py = (height - ph) / 2;
    const p = panel(this, px, py, pw, ph, 0.97);
    const lines = [
      ['W A S D', 'Andar (8 direções) · Dirigir'], ['Shift', 'Correr (gasta resistência)'], ['E', 'Interagir (portas, lojas, bombas, NPCs)'],
      ['F', 'Entrar / sair do veículo'], ['Espaço', 'Soco · Freio de mão no veículo'], ['H', 'Buzina (sirene na viatura)'],
      ['I', 'Inventário'], ['Esc', 'Pausa'], ['Toque', 'Joystick virtual e botões em celulares/tablets'],
    ];
    const items = [bg, p, text(this, width / 2, py + 22, 'CONTROLES', 22, '#f2c230', { fontStyle: 'bold' }).setOrigin(0.5, 0)];
    lines.forEach(([k, d], i) => {
      items.push(text(this, px + 30, py + 72 + i * 34, k, 16, '#7fe0a6', { fontStyle: 'bold' }));
      items.push(text(this, px + 160, py + 72 + i * 34, d, 16, '#e8e6df'));
    });
    const close = button(this, width / 2, py + ph - 34, 180, 40, 'Fechar', () => { c.destroy(); }, { primary: true });
    items.push(close);
    c.add(items);
    this.ui.add(c);
    this.cameras.main.ignore(c.list);
    this.cameras.main.ignore(c);
    this.input.keyboard.once('keydown-ESC', () => c.active && c.destroy());
  }
  update(time, delta) {
    // panorâmica pelo centro da cidade
    this.panT += delta / 1000 * 0.025;
    const n = this.path.length;
    const i = Math.floor(this.panT) % n, f = this.panT % 1;
    const a = this.path[i], b = this.path[(i + 1) % n];
    const e = f * f * (3 - 2 * f);
    const s = Iso.toScreen(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e);
    this.cameras.main.centerOn(s.x - 150, s.y);
  }
}

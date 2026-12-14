// Seleção e customização do personagem (presets, nome, pele, cabelo, roupas) com prévia animada.
import Phaser from 'phaser';
import { CharacterSprite } from '../entities/CharacterSprite.js';
import { PRESETS, SKIN_TONES, HAIR_COLORS, HAIR_STYLES, HAIR_STYLE_NAMES, SHIRT_COLORS, PANTS_COLORS } from '../data/characters.js';
import { State } from '../systems/GameState.js';
import { AudioManager } from '../audio/AudioManager.js';
import { button, text, panel } from '../ui/widgets.js';
import { COLORS } from '../config/constants.js';

export class CharacterSelectScene extends Phaser.Scene {
  constructor() { super('CharacterSelect'); }
  create() {
    this.presetIdx = 0;
    this.look = { ...PRESETS[0] };
    this.name = PRESETS[0].name;
    this.t = 0; this.dir = 2;
    this.build();
    this.scale.on('resize', this.rebuild, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.rebuild, this));
    this.input.keyboard.on('keydown', (e) => {
      if (e.key === 'Backspace') { this.name = this.name.slice(0, -1); this.refresh(); }
      else if (e.key === 'Enter') this.start();
      else if (e.key === 'Escape') this.scene.start('Menu');
      else if (e.key.length === 1 && /[\p{L}0-9 ]/u.test(e.key) && this.name.length < 14) { this.name += e.key; this.refresh(); }
    });
  }
  rebuild() { this.children.removeAll(true); this.build(); }
  build() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#10131a');
    const narrow = width < 760;
    const cx = narrow ? width / 2 : width * 0.3;
    const g = this.add.graphics();
    g.fillStyle(0x1a2030, 1); g.fillEllipse(cx, height * (narrow ? 0.3 : 0.55) + 6, 200, 80);
    g.lineStyle(2, 0xf2c230, 0.4); g.strokeEllipse(cx, height * (narrow ? 0.3 : 0.55) + 6, 200, 80);
    text(this, width / 2, 20, 'CRIE SEU PERSONAGEM', 26, '#f2c230', { fontStyle: 'bold' }).setOrigin(0.5, 0);
    this.preview = new CharacterSprite(this, this.look);
    this.preview.container.setPosition(cx, height * (narrow ? 0.3 : 0.55)).setScale(narrow ? 2.4 : 3.2);
    const px = narrow ? 20 : width * 0.55, pw = narrow ? width - 40 : Math.min(420, width * 0.42);
    let y = narrow ? height * 0.45 : 80;
    panel(this, px - 10, y - 10, pw + 20, 7 * 50 + 20);
    const rows = [
      ['Estilo', () => `${this.presetIdx + 1}/${PRESETS.length}`, (d) => { this.presetIdx = (this.presetIdx + d + PRESETS.length) % PRESETS.length; this.look = { ...PRESETS[this.presetIdx] }; this.name = PRESETS[this.presetIdx].name; }],
      ['Nome', () => this.name + (Math.floor(this.t * 2) % 2 ? '|' : ' '), null],
      ['Pele', () => null, (d) => this.cycle('skin', SKIN_TONES, d), 'skin'],
      ['Cabelo', () => HAIR_STYLE_NAMES[this.look.hairStyle], (d) => this.cycle('hairStyle', HAIR_STYLES, d)],
      ['Cor do cabelo', () => null, (d) => this.cycle('hair', HAIR_COLORS, d), 'hair'],
      ['Camisa', () => null, (d) => this.cycle('shirt', SHIRT_COLORS, d), 'shirt'],
      ['Calça', () => null, (d) => this.cycle('pants', PANTS_COLORS, d), 'pants'],
    ];
    this.rowTexts = [];
    for (const [label, val, fn, swatch] of rows) {
      text(this, px, y + 6, label, 15, COLORS.muted);
      const vt = text(this, px + pw * 0.62, y + 6, '', 16, '#ffffff', { fontStyle: 'bold' }).setOrigin(0.5, 0);
      const sw = swatch ? this.add.rectangle(px + pw * 0.62, y + 16, 46, 18, 0xffffff).setStrokeStyle(1, 0x000000) : null;
      this.rowTexts.push({ vt, val, sw, swatch });
      if (fn) {
        button(this, px + pw * 0.38, y + 16, 34, 30, '<', () => { fn(-1); this.refresh(); }, { size: 16 });
        button(this, px + pw - 18, y + 16, 34, 30, '>', () => { fn(1); this.refresh(); }, { size: 16 });
      } else text(this, px + pw - 2, y + 8, '(digite)', 12, COLORS.muted).setOrigin(1, 0);
      y += 50;
    }
    const by = Math.min(height - 40, y + 40);
    button(this, px + pw * 0.27, by, pw * 0.48, 46, 'Voltar', () => this.scene.start('Menu'));
    button(this, px + pw * 0.77, by, pw * 0.44, 46, 'Começar', () => this.start(), { primary: true });
    if (!narrow) text(this, cx, height * 0.55 + 70, 'Setas na prévia: gire o personagem', 12, COLORS.muted).setOrigin(0.5);
    const hit = this.add.zone(cx, height * (narrow ? 0.3 : 0.55) - 60, 220, 240).setInteractive();
    hit.on('pointerdown', () => { this.dir = (this.dir + 1) % 8; });
    this.refresh();
  }
  cycle(key, list, d) {
    const i = list.indexOf(this.look[key]);
    this.look[key] = list[(i + d + list.length) % list.length];
  }
  refresh() {
    this.preview.setAppearance(this.look);
    for (const r of this.rowTexts) {
      const v = r.val();
      r.vt.setText(v ?? '');
      if (r.sw) r.sw.setFillStyle(parseInt(this.look[r.swatch].replace('#', ''), 16));
    }
  }
  start() {
    const name = this.name.trim() || 'Forasteiro';
    State.newGame(this.look, name);
    AudioManager.stopMusic();
    AudioManager.play('mission');
    this.scene.start('World');
  }
  update(time, delta) {
    const dt = delta / 1000;
    this.t += dt;
    if (Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2)) this.rowTexts[1].vt.setText(this.rowTexts[1].val());
    // alterna entre parado e andando, girando devagar
    const phase = Math.floor(this.t / 2.5) % 2;
    if (Math.floor(this.t / 2.5) !== Math.floor((this.t - dt) / 2.5) && phase === 0) this.dir = (this.dir + 1) % 8;
    this.preview.update(dt, phase ? 'walk' : 'idle', this.dir);
  }
}

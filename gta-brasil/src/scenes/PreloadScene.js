import Phaser from 'phaser';
import { FONT, GAME_TITLE } from '../config/constants.js';
import { AudioManager } from '../audio/AudioManager.js';
import { createUITextures } from '../ui/UITextures.js';

export class PreloadScene extends Phaser.Scene {
  constructor() { super('Preload'); }
  preload() {
    const { width, height } = this.scale;
    const title = this.add.text(width / 2, height / 2 - 60, GAME_TITLE, { fontFamily: FONT, fontSize: '48px', fontStyle: 'bold', color: '#f2c230' }).setOrigin(0.5);
    title.setStroke('#1d5c35', 8);
    const barBg = this.add.rectangle(width / 2, height / 2 + 10, 360, 14, 0x222631).setOrigin(0.5);
    const bar = this.add.rectangle(width / 2 - 178, height / 2 + 10, 0, 10, 0x2fbf71).setOrigin(0, 0.5);
    const label = this.add.text(width / 2, height / 2 + 40, 'Carregando Vale Sombrio...', { fontFamily: FONT, fontSize: '16px', color: '#9aa0ab' }).setOrigin(0.5);
    this.load.on('progress', (p) => { bar.width = 356 * p; });
    this.load.on('fileprogress', (f) => { label.setText(`Carregando: ${f.key}`); });
    barBg.setStrokeStyle(1, 0x3a4050);

    this.load.setPath('assets/');
    this.load.image('tiles_ground', 'tilesets/ground.png');
    this.load.tilemapTiledJSON('map_vale_sombrio', 'maps/vale_sombrio.json');
    for (const k of ['interior_casa', 'interior_loja', 'interior_oficina', 'interior_servico']) this.load.tilemapTiledJSON('map_' + k, `maps/${k}.json`);

    const cm = this.cache.json.get('meta_characters');
    for (const layer of cm.layers) this.load.spritesheet('char_' + layer, `characters/char_${layer}.png`, { frameWidth: cm.cell.w, frameHeight: cm.cell.h });

    const vm = this.cache.json.get('meta_vehicles');
    for (const [name, m] of Object.entries(vm)) {
      for (const layer of ['base', 'paint', ...(m.hasLights ? ['lights'] : [])]) {
        this.load.spritesheet(`veh_${name}_${layer}`, `vehicles/veh_${name}_${layer}.png`, { frameWidth: m.frameW, frameHeight: m.frameH });
      }
    }
    const bm = this.cache.json.get('meta_buildings');
    for (const key of Object.keys(bm)) {
      this.load.image('bld_' + key, `buildings/bld_${key}.png`);
      this.load.image('bld_' + key + '_shadow', `buildings/bld_${key}_shadow.png`);
    }
    this.load.atlas('props', 'props/props.png', 'props/props.json');
    AudioManager.preloadOptional(this);
  }
  create() {
    createUITextures(this);
    AudioManager.init(this.game);
    this.scene.start('Menu');
  }
}

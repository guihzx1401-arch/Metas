import Phaser from 'phaser';
import { Settings } from '../systems/Settings.js';

// Carrega apenas os metadados necessários para montar a lista completa de assets.
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    this.load.setPath('assets/');
    this.load.json('meta_vehicles', 'vehicles/vehicles.json');
    this.load.json('meta_buildings', 'buildings/buildings.json');
    this.load.json('meta_characters', 'characters/characters.json');
    this.load.json('meta_props', 'props/props_meta.json');
    this.load.json('meta_ground', 'tilesets/ground.json');
  }
  create() {
    Settings.load();
    this.scene.start('Preload');
  }
}

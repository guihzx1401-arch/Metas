// Utilitário para escrever mapas no formato JSON do Tiled (orientação isométrica, 64x32).
import fs from 'node:fs';
import path from 'node:path';

export class TiledMap {
  constructor(width, height, tileset) {
    this.width = width; this.height = height;
    this.tileset = tileset; // {name, image, imagewidth, imageheight, tilecount, columns}
    this.layers = [];
    this.nextObjectId = 1;
    this.properties = [];
  }
  tileLayer(name, fill = 0) {
    const layer = { id: this.layers.length + 1, name, type: 'tilelayer', width: this.width, height: this.height, x: 0, y: 0, opacity: 1, visible: true, data: new Array(this.width * this.height).fill(fill) };
    this.layers.push(layer);
    return {
      set: (x, y, tile) => { if (x >= 0 && y >= 0 && x < this.width && y < this.height) layer.data[y * this.width + x] = tile + 1; },
      get: (x, y) => (x >= 0 && y >= 0 && x < this.width && y < this.height ? layer.data[y * this.width + x] - 1 : -1),
      layer,
    };
  }
  objectLayer(name) {
    const layer = { id: this.layers.length + 1, name, type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0, objects: [] };
    this.layers.push(layer);
    const map = this;
    const props = (p) => Object.entries(p || {}).map(([k, v]) => ({ name: k, type: typeof v === 'number' ? (Number.isInteger(v) ? 'int' : 'float') : typeof v === 'boolean' ? 'bool' : 'string', value: v }));
    return {
      // Em mapas isométricos do Tiled, coordenadas de objetos usam tileheight x tileheight por tile (32 px).
      rect: (name, type, tx, ty, tw, th, p) => { const o = { id: map.nextObjectId++, name, type, x: tx * 32, y: ty * 32, width: tw * 32, height: th * 32, rotation: 0, visible: true, properties: props(p) }; layer.objects.push(o); return o; },
      point: (name, type, tx, ty, p) => { const o = { id: map.nextObjectId++, name, type, x: tx * 32, y: ty * 32, width: 0, height: 0, point: true, rotation: 0, visible: true, properties: props(p) }; layer.objects.push(o); return o; },
      layer,
    };
  }
  save(file, extraProps = {}) {
    const ts = this.tileset;
    const json = {
      compressionlevel: -1, height: this.height, width: this.width, infinite: false, orientation: 'isometric', renderorder: 'right-down',
      tiledversion: '1.10.2', version: '1.10', type: 'map', tileheight: 32, tilewidth: 64,
      nextlayerid: this.layers.length + 1, nextobjectid: this.nextObjectId,
      properties: Object.entries(extraProps).map(([k, v]) => ({ name: k, type: 'string', value: String(v) })),
      layers: this.layers,
      tilesets: [{ firstgid: 1, name: ts.name, image: ts.image, imagewidth: ts.imagewidth, imageheight: ts.imageheight, tilewidth: 64, tileheight: 32, tilecount: ts.tilecount, columns: ts.columns, margin: 0, spacing: 0 }],
    };
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(json));
  }
}

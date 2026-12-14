// Importa mapas JSON exportados pelo Tiled (orientação isométrica) e cria camadas, construções,
// objetos, colisões e listas de dados (trânsito, pedestres, spawns, zonas).
import { Iso } from './IsoMath.js';
import { Building } from './Building.js';
import { CollisionWorld } from './CollisionWorld.js';
import { TILE, DEPTH } from '../config/constants.js';

export function tiledProps(obj) {
  const out = {};
  for (const p of obj.properties || []) out[p.name] = p.value;
  return out;
}

export function loadTiledMap(scene, key, opts = {}) {
  const map = scene.make.tilemap({ key });
  const tileset = map.addTilesetImage(map.tilesets[0].name, 'tiles_ground');
  const layers = [];
  map.layers.forEach((ld, i) => {
    const layer = map.createLayer(ld.name, tileset, -TILE, 0);
    layer.setDepth(DEPTH.GROUND + i);
    layers.push(layer);
  });
  const widthPx = map.width * TILE, heightPx = map.height * TILE;
  const collision = new CollisionWorld(scene, widthPx, heightPx);
  const result = { map, layers, widthPx, heightPx, collision, buildings: [], props: [], vehicles: [], trafficNodes: [], pedNodes: [], spawns: [], zones: [], signals: new Map(), mapProps: {} };
  for (const p of map.properties || []) result.mapProps[p.name] = p.value;

  const bmeta = scene.cache.json.get('meta_buildings');
  const pmeta = scene.cache.json.get('meta_props');
  const objLayer = (name) => (map.getObjectLayer(name)?.objects || []);

  for (const o of objLayer('construcoes')) {
    const p = tiledProps(o);
    const meta = bmeta[p.model];
    if (!meta) { console.warn('Modelo de construção desconhecido:', p.model); continue; }
    const b = new Building(scene, { ...p, x: o.x, y: o.y, model: p.model }, meta);
    b.id = p.id || `bld_${o.id}`;
    b.label = p.label || '';
    result.buildings.push(b);
    if (meta.solid) collision.addRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, 'building');
    if (meta.colliders) for (const c of meta.colliders) collision.addRect(b.x0 + c.x * TILE, b.y0 + c.y * TILE, c.w * TILE, c.h * TILE, 'pillar');
  }

  for (const o of objLayer('objetos')) {
    const p = tiledProps(o);
    let frame = o.name;
    if (frame.startsWith('semaforo_')) frame = `${frame}_2`;
    const m = pmeta[frame];
    if (!m) { console.warn('Objeto desconhecido:', o.name); continue; }
    const s = Iso.toScreen(o.x, o.y);
    const img = scene.add.image(s.x, s.y, 'props', frame).setOrigin(m.anchor.x, m.anchor.y).setDepth(Iso.depth(o.x, o.y));
    const prop = { name: o.name, x: o.x, y: o.y, img, props: p };
    result.props.push(prop);
    if (p.signal) {
      if (!result.signals.has(p.signal)) result.signals.set(p.signal, []);
      result.signals.get(p.signal).push(prop);
    }
    const c = m.collide;
    if (c) {
      if (c.r) collision.addRect(o.x - c.r * TILE, o.y - c.r * TILE, c.r * 2 * TILE, c.r * 2 * TILE, 'prop');
      else collision.addRect(o.x - (c.w * TILE) / 2, o.y - (c.h * TILE) / 2, c.w * TILE, c.h * TILE, 'prop');
    }
  }

  for (const o of objLayer('veiculos')) result.vehicles.push({ tiledId: o.id, x: o.x, y: o.y, ...tiledProps(o) });
  for (const o of objLayer('transito')) result.trafficNodes.push({ name: o.name, x: o.x, y: o.y, ...tiledProps(o) });
  for (const o of objLayer('pedestres')) result.pedNodes.push({ name: o.name, x: o.x, y: o.y, ...tiledProps(o) });
  for (const o of objLayer('spawns')) result.spawns.push({ name: o.name, type: o.type || o.class, x: o.x, y: o.y, ...tiledProps(o) });
  for (const o of objLayer('zonas')) result.zones.push({ name: o.name, x: o.x, y: o.y, w: o.width, h: o.height });
  for (const o of objLayer('colisao')) collision.addRect(o.x, o.y, o.width, o.height, 'extra');

  // bordas do mapa
  collision.addRect(-64, -64, widthPx + 128, 64, 'edge');
  collision.addRect(-64, heightPx, widthPx + 128, 64, 'edge');
  collision.addRect(-64, 0, 64, heightPx, 'edge');
  collision.addRect(widthPx, 0, 64, heightPx, 'edge');

  result.zoneAt = (x, y) => result.zones.find((z) => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h)?.name || null;
  result.screenBounds = { x: -heightPx, y: 0, w: widthPx + heightPx, h: (widthPx + heightPx) / 2 };
  return result;
}

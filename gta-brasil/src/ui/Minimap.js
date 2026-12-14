// Minimapa circular na mesma orientação isométrica da câmera (pré-renderizado em uma CanvasTexture).
import { Iso } from '../world/IsoMath.js';

const SCALE = 1 / 16; // tela isométrica -> minimapa (tile 64px -> 4px)

export class Minimap {
  constructor(scene, world, radius = 84) {
    this.scene = scene;
    this.world = world;
    this.radius = radius;
    this.build();
    this.container = scene.add.container(0, 0);
    this.bg = scene.add.circle(0, 0, radius + 4, 0x0d0f14, 0.85).setStrokeStyle(2, 0xf2c230, 0.8);
    this.img = scene.add.image(0, 0, 'minimap').setOrigin(0, 0);
    this.layer = scene.add.container(0, 0, [this.img]);
    const maskShape = scene.make.graphics({}, false);
    this.maskShape = maskShape;
    this.layer.setMask(maskShape.createGeometryMask());
    this.target = scene.add.image(0, 0, 'ui_marker').setScale(0.55).setOrigin(0.5, 1);
    this.playerIcon = scene.add.image(0, 0, 'ic_player');
    this.north = scene.add.text(0, -radius - 2, 'N', { fontFamily: 'sans-serif', fontSize: '11px', color: '#f2c230', fontStyle: 'bold' }).setOrigin(0.5);
    this.container.add([this.bg, this.layer, this.target, this.playerIcon, this.north]);
  }
  build() {
    if (this.scene.textures.exists('minimap')) return;
    const map = this.world.map;
    const W = map.width, H = map.height;
    const tw = 4, th = 2;
    const cw = (W + H) * tw / 2 + 4, ch = (W + H) * th / 2 + 4;
    const tex = this.scene.textures.createCanvas('minimap', cw, ch);
    const ctx = tex.getContext();
    const ids = this.scene.cache.json.get('meta_ground').ids;
    const color = {};
    const C = (names, c) => names.forEach((n) => { color[ids[n]] = c; });
    C(['grass', 'grass_b', 'grass_flowers'], '#4f7a3a'); C(['grass_dark'], '#355a2c');
    C(['dirt', 'dirt_road', 'farmland', 'sand'], '#8a6a46'); C(['crops'], '#5d8a3a'); C(['gravel'], '#77736c');
    C(['concrete', 'floor_concrete', 'parking_x'], '#8e8e8a');
    C(['sidewalk', 'sidewalk_pt', 'curb_n', 'curb_s', 'curb_e', 'curb_w', 'curb_nw', 'curb_ne', 'curb_sw', 'curb_se'], '#a8a49c');
    const data = map.layers[0].data;
    const ox = H * tw / 2 + 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = data[y][x].index - 1;
      ctx.fillStyle = color[t] || '#2b2d33';
      const sx = ox + (x - y) * tw / 2, sy = (x + y) * th / 2 + 2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 2, sy + 1); ctx.lineTo(sx, sy + 2); ctx.lineTo(sx - 2, sy + 1); ctx.closePath(); ctx.fill();
    }
    // construções
    for (const b of this.world.buildings) {
      if (!b.meta.solid) continue;
      const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([lx, ly]) => { const s = Iso.toScreen(lx, ly); return [s.x * SCALE + ox, s.y * SCALE + 2]; });
      ctx.fillStyle = b.meta.interior && b.meta.interior !== 'casa' ? '#c9a44a' : '#6d4c40';
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    }
    tex.refresh();
    this.originX = ox; this.originY = 2;
  }
  setPosition(x, y) {
    this.container.setPosition(x, y);
    this.maskShape.clear(); this.maskShape.fillStyle(0xffffff); this.maskShape.fillCircle(x, y, this.radius);
  }
  update(px, py, heading, target) {
    const ox = this.originX ?? (this.world.map.height * 2 + 2);
    const s = Iso.toScreen(px, py);
    const mx = s.x * SCALE + ox, my = s.y * SCALE + 2;
    this.img.setPosition(-mx, -my);
    // ícone aponta para a direção na tela
    const hs = Iso.toScreen(Math.cos(heading), Math.sin(heading));
    this.playerIcon.setRotation(Math.atan2(hs.y, hs.x) + Math.PI / 2);
    if (target) {
      const t = Iso.toScreen(target.x, target.y);
      let dx = (t.x - s.x) * SCALE, dy = (t.y - s.y) * SCALE;
      const d = Math.hypot(dx, dy), r = this.radius - 6;
      if (d > r) { dx *= r / d; dy *= r / d; }
      this.target.setVisible(true).setPosition(dx, dy + 6);
    } else this.target.setVisible(false);
  }
  // muda o tamanho do círculo (tecla M alterna entre minimapa e mapa ampliado)
  setRadius(r) {
    this.radius = r;
    this.bg.setRadius(r + 4);
    this.north.setY(-r - 2);
    this.setPosition(this.container.x, this.container.y);
  }
  setVisible(v) { this.container.setVisible(v); }
}

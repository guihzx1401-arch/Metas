// Colisores estáticos do mundo (espaço lógico): retângulos com índice espacial.
// Os mesmos retângulos alimentam o Arcade Physics (personagens) e o SAT dos veículos.
export class CollisionWorld {
  constructor(scene, widthPx, heightPx) {
    this.scene = scene;
    this.cell = 128;
    this.grid = new Map();
    this.rects = [];
    this.group = scene.physics.add.staticGroup();
    this.width = widthPx; this.height = heightPx;
    scene.physics.world.setBounds(0, 0, widthPx, heightPx);
  }
  addRect(x, y, w, h, tag = 'wall', physics = true) {
    const r = { id: this.rects.length, x, y, w, h, tag };
    this.rects.push(r);
    const c = this.cell;
    for (let gx = Math.floor(x / c); gx <= Math.floor((x + w) / c); gx++)
      for (let gy = Math.floor(y / c); gy <= Math.floor((y + h) / c); gy++) {
        const k = gx * 10000 + gy;
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(r);
      }
    if (physics) {
      const z = this.scene.add.zone(x + w / 2, y + h / 2, w, h);
      this.group.add(z);
      r.zone = z;
    }
    return r;
  }
  query(x0, y0, x1, y1, out = []) {
    out.length = 0;
    const c = this.cell;
    const seen = this._seen || (this._seen = new Set());
    seen.clear();
    for (let gx = Math.floor(x0 / c); gx <= Math.floor(x1 / c); gx++)
      for (let gy = Math.floor(y0 / c); gy <= Math.floor(y1 / c); gy++) {
        const list = this.grid.get(gx * 10000 + gy);
        if (!list) continue;
        for (const r of list) {
          if (seen.has(r.id)) continue;
          seen.add(r.id);
          if (r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0) out.push(r);
        }
      }
    return out;
  }
  // ponto livre? (usado para posicionar o jogador ao sair de veículos)
  isFree(x, y, radius = 6) {
    if (x < radius || y < radius || x > this.width - radius || y > this.height - radius) return false;
    return this.query(x - radius, y - radius, x + radius, y + radius).length === 0;
  }
}

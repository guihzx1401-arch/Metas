// Construção isométrica com ordenação de profundidade por faixas verticais.
// Cada faixa de 16 px da imagem recebe a profundidade da borda frontal da pegada naquela coluna,
// permitindo que personagens passem atrás e na frente do mesmo prédio corretamente.
// Quando o jogador fica escondido atrás do prédio, a construção fica translúcida (estilo PZ).
import { Iso } from './IsoMath.js';
import { TILE, DEPTH } from '../config/constants.js';

const STRIP = 16;

export class Building {
  constructor(scene, obj, meta) {
    this.scene = scene;
    this.model = obj.model;
    this.meta = meta;
    this.props = obj;
    this.x0 = obj.x; this.y0 = obj.y;                 // px lógicos
    this.x1 = obj.x + meta.w * TILE; this.y1 = obj.y + meta.d * TILE;
    const corner = Iso.toScreen(this.x0, this.y0);
    this.left = corner.x - meta.originX;
    this.top = corner.y - meta.originY;
    this.width = meta.width; this.height = meta.height;
    this.alpha = 1; this.targetAlpha = 1;
    this.shadow = scene.add.image(this.left, this.top, `bld_${this.model}_shadow`).setOrigin(0, 0).setDepth(DEPTH.SHADOW);
    this.strips = [];
    const dMin = this.x0 - this.y1, dMax = this.x1 - this.y0;
    for (let sx = 0; sx < meta.width; sx += STRIP) {
      const w = Math.min(STRIP, meta.width - sx);
      const a = Phaser_clamp(this.left + sx, dMin, dMax), b = Phaser_clamp(this.left + sx + w, dMin, dMax);
      const depth = Math.min(this.front(a), this.front(b));
      const img = scene.add.image(this.left, this.top, 'bld_' + this.model).setOrigin(0, 0).setCrop(sx, 0, w, meta.height).setDepth(depth);
      this.strips.push(img);
    }
  }
  // soma (x+y) da borda frontal da pegada na diagonal d = x - y
  front(d) { return Math.min(2 * this.x1 - d, 2 * this.y1 + d); }
  // verdadeiro se um ponto lógico está escondido atrás da construção
  occludes(lx, ly, height = 60) {
    const s = Iso.toScreen(lx, ly);
    if (s.x < this.left || s.x > this.left + this.width || s.y - height > this.top + this.height || s.y < this.top) return false;
    const d = lx - ly;
    if (d < this.x0 - this.y1 - 8 || d > this.x1 - this.y0 + 8) return false;
    const inside = lx >= this.x0 && lx <= this.x1 && ly >= this.y0 && ly <= this.y1;
    // estruturas vazadas (cobertura do posto): quem está embaixo fica escondido pelo teto
    if (inside) return this.meta.solid === false;
    const dc = Phaser_clamp(d, this.x0 - this.y1, this.x1 - this.y0);
    return lx + ly < this.front(dc) - 2;
  }
  setVisible(v) {
    if (this.visible === v) return;
    this.visible = v;
    this.shadow.setVisible(v);
    for (const s of this.strips) s.setVisible(v);
  }
  updateFade(dt) {
    if (this.alpha === this.targetAlpha) return;
    const k = Math.min(1, dt * 8);
    this.alpha += (this.targetAlpha - this.alpha) * k;
    if (Math.abs(this.alpha - this.targetAlpha) < 0.01) this.alpha = this.targetAlpha;
    for (const s of this.strips) s.setAlpha(this.alpha);
  }
  // ponto (px lógicos) na frente de cada porta
  doorPoints() {
    return (this.meta.doors || []).map((d) => {
      const at = d.at * TILE;
      let x, y, ox = 0, oy = 0;
      if (d.side === '+y') { x = this.x0 + at; y = this.y1; oy = 1; }
      else if (d.side === '-y') { x = this.x0 + at; y = this.y0; oy = -1; }
      else if (d.side === '+x') { x = this.x1; y = this.y0 + at; ox = 1; }
      else { x = this.x0; y = this.y0 + at; ox = -1; }
      return { x: x + ox * 10, y: y + oy * 10, side: d.side, ox, oy };
    });
  }
}

function Phaser_clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

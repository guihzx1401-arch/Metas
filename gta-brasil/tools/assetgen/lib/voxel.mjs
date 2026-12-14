// Renderizador voxel -> pixel art isométrica (projeção 2:1, idêntica à câmera do jogo).
// Unidades: 1 voxel = 1/16 de tile (1 tile = 32 px lógicos = 64x32 px na tela).
// Tela: sx = 2(X - Y), sy = (X + Y) - Z*Z_SCALE. Direção de visão = (1,1,1).
import { RGBAImage, hash3 } from './image.mjs';

export const Z_SCALE = 2;
// Luz vinda da esquerda/cima da tela: face +y clara, face +x escura, topo mais claro
export const LIGHT = normalize([-0.35, 0.55, 1.0]);
const AMBIENT = 0.56;
const DIFFUSE = 0.52;

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
}

const FACES = [
  { n: [1, 0, 0], d: [1, 0, 0] },
  { n: [-1, 0, 0], d: [-1, 0, 0] },
  { n: [0, 1, 0], d: [0, 1, 0] },
  { n: [0, -1, 0], d: [0, -1, 0] },
  { n: [0, 0, 1], d: [0, 0, 1] },
  { n: [0, 0, -1], d: [0, 0, -1] },
];

const K = (x, y, z) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);

export class Part {
  constructor(name = 'part', opts = {}) {
    this.name = name;
    this.vox = new Map();
    this.noise = opts.noise ?? 0.05;
    this.samples = opts.samples ?? 3;
    this._surface = null;
  }
  set(x, y, z, color, layer = 'base', emissive = false) {
    if (!color) return;
    this.vox.set(K(x, y, z), { x, y, z, c: color, l: layer, e: emissive });
    this._surface = null;
  }
  get(x, y, z) { return this.vox.get(K(x, y, z)); }
  has(x, y, z) { return this.vox.has(K(x, y, z)); }
  del(x, y, z) { this.vox.delete(K(x, y, z)); this._surface = null; }
  // caixa [x0,x1) x [y0,y1) x [z0,z1); color pode ser função (x,y,z) => cor | null
  box(x0, y0, z0, x1, y1, z1, color, layer = 'base', emissive = false) {
    for (let x = x0; x < x1; x++)
      for (let y = y0; y < y1; y++)
        for (let z = z0; z < z1; z++) {
          const c = typeof color === 'function' ? color(x, y, z) : color;
          if (c) this.set(x, y, z, c, layer, emissive);
        }
    return this;
  }
  // preenche onde shape(x,y,z) retorna verdadeiro dentro da caixa limite
  shape(x0, y0, z0, x1, y1, z1, test, color, layer = 'base', emissive = false) {
    for (let x = x0; x < x1; x++)
      for (let y = y0; y < y1; y++)
        for (let z = z0; z < z1; z++) {
          if (!test(x + 0.5, y + 0.5, z + 0.5)) continue;
          const c = typeof color === 'function' ? color(x, y, z) : color;
          if (c) this.set(x, y, z, c, layer, emissive);
        }
    return this;
  }
  carve(x0, y0, z0, x1, y1, z1, test = null) {
    for (let x = x0; x < x1; x++)
      for (let y = y0; y < y1; y++)
        for (let z = z0; z < z1; z++) {
          if (test && !test(x + 0.5, y + 0.5, z + 0.5)) continue;
          this.vox.delete(K(x, y, z));
        }
    this._surface = null;
    return this;
  }
  // repinta voxels existentes
  paint(x0, y0, z0, x1, y1, z1, color, layer = null, emissive = null) {
    for (let x = x0; x < x1; x++)
      for (let y = y0; y < y1; y++)
        for (let z = z0; z < z1; z++) {
          const v = this.vox.get(K(x, y, z));
          if (!v) continue;
          const c = typeof color === 'function' ? color(x, y, z, v) : color;
          if (!c) continue;
          v.c = c;
          if (layer) v.l = layer;
          if (emissive !== null) v.e = emissive;
        }
    this._surface = null;
    return this;
  }
  surface() {
    if (this._surface) return this._surface;
    const s = this.samples;
    const pts = [];
    for (const v of this.vox.values()) {
      const nf = this.noise ? 1 + (hash3(v.x, v.y, v.z, 7) - 0.5) * 2 * this.noise : 1;
      const col = [v.c[0] * nf, v.c[1] * nf, v.c[2] * nf];
      for (const f of FACES) {
        if (this.vox.has(K(v.x + f.d[0], v.y + f.d[1], v.z + f.d[2]))) continue;
        for (let i = 0; i < s; i++) {
          for (let j = 0; j < s; j++) {
            const a = (i + 0.5) / s;
            const b = (j + 0.5) / s;
            let px, py, pz;
            if (f.n[0] !== 0) { px = v.x + (f.n[0] > 0 ? 1 : 0); py = v.y + a; pz = v.z + b; }
            else if (f.n[1] !== 0) { px = v.x + a; py = v.y + (f.n[1] > 0 ? 1 : 0); pz = v.z + b; }
            else { px = v.x + a; py = v.y + b; pz = v.z + (f.n[2] > 0 ? 1 : 0); }
            pts.push(px, py, pz, f.n[0], f.n[1], f.n[2], col[0], col[1], col[2], v.l, v.e ? 1 : 0);
          }
        }
      }
    }
    this._surface = pts;
    return pts;
  }
}

// ---------- matrizes 3x4 ----------
export function matIdentity() { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; }
export function matMul(a, b) { // a*b (aplica b primeiro)
  const r = new Array(12);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      r[i * 4 + j] = a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j];
    }
    r[i * 4 + 3] = a[i * 4] * b[3] + a[i * 4 + 1] * b[7] + a[i * 4 + 2] * b[11] + a[i * 4 + 3];
  }
  return r;
}
export function matTranslate(x, y, z) { return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]; }
export function matRotX(a) { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }
export function matRotY(a) { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }
export function matRotZ(a) { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; }
// rotação em torno de um pivô
export function matRotAbout(pivot, rx = 0, ry = 0, rz = 0) {
  let m = matTranslate(-pivot[0], -pivot[1], -pivot[2]);
  if (rx) m = matMul(matRotX(rx), m);
  if (ry) m = matMul(matRotY(ry), m);
  if (rz) m = matMul(matRotZ(rz), m);
  return matMul(matTranslate(pivot[0], pivot[1], pivot[2]), m);
}

function darken(c, f) { return [c[0] * f, c[1] * f, c[2] * f]; }

/**
 * Renderiza um conjunto de partes.
 * opts: { width, height, ox, oy, items:[{part, mat}], world: mat global, layers: [...nomes],
 *         outline: bool|'base', outlineLayer, shadow: 'inline'|'separate'|false, edge: bool,
 *         zTest: Float32Array (só desenha pontos à frente), onlyLayers: Set }
 */
export function render(opts) {
  const W = opts.width, H = opts.height;
  const ox = opts.ox, oy = opts.oy;
  const N = W * H;
  const depth = new Float32Array(N).fill(-1e9);
  const colR = new Float32Array(N), colG = new Float32Array(N), colB = new Float32Array(N);
  const owner = new Int16Array(N).fill(-1);
  const shadowMask = opts.shadow ? new Uint8Array(N) : null;
  const layerNames = opts.layers || ['base'];
  const layerIndex = new Map(layerNames.map((n, i) => [n, i]));
  const world = opts.world || matIdentity();
  const zTest = opts.zTest || null;
  const L = LIGHT;
  const sx_ = L[0] / L[2], sy_ = L[1] / L[2];

  for (const item of opts.items) {
    const m = matMul(world, item.mat || matIdentity());
    const pts = item.part.surface();
    for (let k = 0; k < pts.length; k += 11) {
      const x = pts[k], y = pts[k + 1], z = pts[k + 2];
      const X = m[0] * x + m[1] * y + m[2] * z + m[3];
      const Y = m[4] * x + m[5] * y + m[6] * z + m[7];
      const Z = m[8] * x + m[9] * y + m[10] * z + m[11];
      if (shadowMask && Z > 0.4 && !item.noShadow) {
        const Xs = X - sx_ * Z, Ys = Y - sy_ * Z;
        const px = Math.floor(ox + 2 * (Xs - Ys)), py = Math.floor(oy + (Xs + Ys));
        if (px >= 0 && py >= 0 && px < W && py < H) shadowMask[py * W + px] = 1;
      }
      const nx0 = pts[k + 3], ny0 = pts[k + 4], nz0 = pts[k + 5];
      const nx = m[0] * nx0 + m[1] * ny0 + m[2] * nz0;
      const ny = m[4] * nx0 + m[5] * ny0 + m[6] * nz0;
      const nz = m[8] * nx0 + m[9] * ny0 + m[10] * nz0;
      if (nx + ny + nz < -0.02) continue; // face de costas
      const px = Math.floor(ox + 2 * (X - Y));
      const py = Math.floor(oy + (X + Y) - Z_SCALE * Z);
      if (px < 0 || py < 0 || px >= W || py >= H) continue;
      const i = py * W + px;
      const d = X + Y + Z;
      if (d <= depth[i]) continue;
      if (zTest && d <= zTest[i]) continue;
      depth[i] = d;
      let f = 1;
      if (!pts[k + 10]) {
        const dot = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
        f = (AMBIENT + DIFFUSE * dot) * 1.08;
      }
      colR[i] = pts[k + 6] * f; colG[i] = pts[k + 7] * f; colB[i] = pts[k + 8] * f;
      owner[i] = layerIndex.has(pts[k + 9]) ? layerIndex.get(pts[k + 9]) : 0;
    }
  }

  // escurece pixels atrás de arestas (descontinuidade de profundidade) -> leitura de volume
  if (opts.edge !== false) {
    const thr = opts.edgeThreshold ?? 2.5;
    const dk = new Uint8Array(N);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (owner[i] < 0) continue;
        const d = depth[i];
        if ((x > 0 && owner[i - 1] >= 0 && depth[i - 1] > d + thr) ||
            (x < W - 1 && owner[i + 1] >= 0 && depth[i + 1] > d + thr) ||
            (y > 0 && owner[i - W] >= 0 && depth[i - W] > d + thr)) dk[i] = 1;
      }
    }
    for (let i = 0; i < N; i++) if (dk[i]) { colR[i] *= 0.72; colG[i] *= 0.72; colB[i] *= 0.74; }
  }

  const out = {};
  for (const n of layerNames) out[n] = new RGBAImage(W, H);
  for (let i = 0; i < N; i++) {
    const o = owner[i];
    if (o < 0) continue;
    const img = out[layerNames[o]];
    const d = img.data;
    d[i * 4] = Math.min(255, colR[i]); d[i * 4 + 1] = Math.min(255, colG[i]); d[i * 4 + 2] = Math.min(255, colB[i]); d[i * 4 + 3] = 255;
  }

  // contorno externo escuro (legibilidade estilo pixel art)
  if (opts.outline) {
    const target = out[opts.outlineLayer || layerNames[0]].data;
    const blocked = opts.outlineBlock || null; // não contornar sobre pixels já ocupados (ex.: corpo no passe do cabelo)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (owner[i] >= 0) continue;
        if (blocked && blocked[i]) continue;
        let best = -1, bd = -1e9;
        const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
        for (const j of nb) if (j >= 0 && owner[j] >= 0 && depth[j] > bd) { bd = depth[j]; best = j; }
        if (best < 0) continue;
        const f = 0.32;
        target[i * 4] = colR[best] * f; target[i * 4 + 1] = colG[best] * f; target[i * 4 + 2] = colB[best] * f + 6; target[i * 4 + 3] = 235;
        owner[i] = -2;
      }
    }
  }

  let shadowImg = null;
  if (shadowMask) {
    // fecha pequenos buracos da máscara
    const sm = new Uint8Array(shadowMask);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (sm[i]) continue;
      const c = shadowMask[i - 1] + shadowMask[i + 1] + shadowMask[i - W] + shadowMask[i + W];
      if (c >= 3) sm[i] = 1;
    }
    const alpha = opts.shadowAlpha ?? 80;
    if (opts.shadow === 'separate') {
      shadowImg = new RGBAImage(W, H);
      for (let i = 0; i < N; i++) if (sm[i]) { shadowImg.data[i * 4] = 10; shadowImg.data[i * 4 + 1] = 14; shadowImg.data[i * 4 + 2] = 30; shadowImg.data[i * 4 + 3] = alpha; }
    } else {
      const base = out[layerNames[0]].data;
      for (let i = 0; i < N; i++) {
        if (!sm[i] || owner[i] !== -1) continue;
        if (opts.zTest && opts.zTest[i] > -1e9) continue;
        if (opts.outlineBlock && opts.outlineBlock[i]) continue;
        base[i * 4] = 10; base[i * 4 + 1] = 14; base[i * 4 + 2] = 30; base[i * 4 + 3] = alpha;
      }
    }
  }
  return { layers: out, depth, owner, shadow: shadowImg };
}

// Monta frames em uma folha (spritesheet)
export class Sheet {
  constructor(cols, rows, fw, fh) {
    this.cols = cols; this.rows = rows; this.fw = fw; this.fh = fh;
    this.img = new RGBAImage(cols * fw, rows * fh);
  }
  put(index, img) {
    const cx = (index % this.cols) * this.fw;
    const cy = Math.floor(index / this.cols) * this.fh;
    this.img.blit(img, cx, cy);
  }
}

// Cálculo de caixa útil de um conjunto de imagens (para cortar sobras)
export function bounds(imgs) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const img of imgs) {
    if (!img) continue;
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
      if (img.data[(y * img.width + x) * 4 + 3] > 0) {
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, x1, y1 };
}

export function crop(img, x0, y0, w, h) {
  const out = new RGBAImage(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const sx = x + x0, sy = y + y0;
    if (!img.inside(sx, sy)) continue;
    const i = img.idx(sx, sy), j = out.idx(x, y);
    out.data[j] = img.data[i]; out.data[j + 1] = img.data[i + 1]; out.data[j + 2] = img.data[i + 2]; out.data[j + 3] = img.data[i + 3];
  }
  return out;
}

export { darken };

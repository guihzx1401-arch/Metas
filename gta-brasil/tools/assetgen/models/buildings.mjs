// Construções em voxels (cascas ocas) — casas, comércio, serviços, comunidade e fazenda.
// Pegada: x ∈ [0, w*16), y ∈ [0, d*16). Faces visíveis pela câmera: +x, +y e telhado.
import { Part } from '../lib/voxel.mjs';
import { hash3 } from '../lib/image.mjs';
import { writeText, textWidth } from '../lib/font.mjs';

export const T = 16;     // voxels por tile
export const FH = 46;    // altura de um pavimento (~2,9 m)

const GLASS = [46, 62, 84], GLASS_HI = [104, 132, 158];
const FRAME = [232, 230, 222], BAR = [44, 44, 48];
const DOOR_WOOD = [116, 72, 40];
const CONCRETE = [158, 156, 150];

const mul = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

function materialFn(spec) {
  const base = spec.color || [220, 200, 140];
  if (spec.wall === 'brick') {
    return (t, z) => {
      const row = Math.floor(z / 3);
      if (z % 3 === 0) return [150, 140, 128];
      if ((t + (row % 2) * 3) % 6 === 0) return [150, 140, 128];
      const h = hash3(Math.floor((t + (row % 2) * 3) / 6), row, 0, 9);
      return mul([170, 86, 56], 0.88 + h * 0.22);
    };
  }
  if (spec.wall === 'wood') {
    return (t, z) => (t % 4 === 0 ? mul(base, 0.75) : mul(base, 0.95 + hash3(Math.floor(t / 4), 0, 0, 3) * 0.1));
  }
  return (t, z) => {
    if (z < 4) return mul(base, 0.7); // rodapé
    const h = hash3(Math.floor(t / 4), Math.floor(z / 4), 0, 11);
    return mul(base, 0.96 + h * 0.06 - (z < 10 ? (10 - z) * 0.006 : 0));
  };
}

class Builder {
  constructor(spec) {
    this.spec = spec;
    this.W = spec.w * T; this.D = spec.d * T;
    this.p = new Part(spec.key, { noise: 0.025, samples: 2 });
    this.wallTop = (spec.floors || 1) * FH;
    this.doors = [];
    this.colliders = null;
  }
  // coordenada de voxel em uma face: t ao longo do eixo crescente, out = deslocamento para fora
  at(side, t, z, out = 0) {
    const { W, D } = this;
    switch (side) {
      case '+y': return [t, D - 1 + out, z];
      case '-y': return [t, -out, z];
      case '+x': return [W - 1 + out, t, z];
      case '-x': return [-out, t, z];
    }
  }
  faceLen(side) { return side.endsWith('x') ? this.D : this.W; }
  set(side, t, z, c, out = 0, emissive = false) { const [x, y, zz] = this.at(side, t, z, out); this.p.set(x, y, zz, c, 'base', emissive); }
  // leitura do texto: origem e direção que fazem o texto ficar legível de fora
  text(side, str, tCenter, z, color, out = 1, scale = 1, emissive = false) {
    const tw = textWidth(str, scale);
    const t0 = Math.round(tCenter - tw / 2);
    let origin, dir;
    switch (side) {
      case '+y': origin = this.at(side, t0, z, out); dir = [1, 0]; break;
      case '-y': origin = this.at(side, t0 + tw - 1, z, out); dir = [-1, 0]; break;
      case '+x': origin = this.at(side, t0 + tw - 1, z, out); dir = [0, -1]; break;
      case '-x': origin = this.at(side, t0, z, out); dir = [0, 1]; break;
    }
    writeText(this.p, str, origin, dir, color, 'base', emissive, scale);
  }
  walls(top = this.wallTop, x0 = 0, y0 = 0, x1 = this.W, y1 = this.D, zBase = 0) {
    const mat = materialFn(this.spec);
    for (let z = zBase; z < top; z++) {
      for (let x = x0; x < x1; x++) {
        this.p.set(x, y0, z, mat(x, z), 'base');
        this.p.set(x, y1 - 1, z, mat(x, z), 'base');
      }
      for (let y = y0; y < y1; y++) {
        this.p.set(x0, y, z, mat(y, z), 'base');
        this.p.set(x1 - 1, y, z, mat(y, z), 'base');
      }
    }
    // faixa entre pavimentos
    for (let f = 1; f < (this.spec.floors || 1); f++) {
      const z = f * FH;
      for (let x = x0; x < x1; x++) { this.p.set(x, y1, z, mul(mat(x, 20), 0.85)); this.p.set(x, y0 - 1, z, mul(mat(x, 20), 0.85)); }
      for (let y = y0; y < y1; y++) { this.p.set(x1, y, z, mul(mat(y, 20), 0.85)); this.p.set(x0 - 1, y, z, mul(mat(y, 20), 0.85)); }
    }
  }
  window(side, t0, z0, w = 12, h = 16, bars = true) {
    for (let t = t0 - 1; t < t0 + w + 1; t++) for (let z = z0 - 1; z < z0 + h + 1; z++) {
      const edge = t === t0 - 1 || t === t0 + w || z === z0 - 1 || z === z0 + h;
      if (edge) this.set(side, t, z, FRAME);
      else this.set(side, t, z, (t + z) % 9 === 0 || (t + z) % 9 === 1 ? GLASS_HI : GLASS);
    }
    for (let t = t0 - 2; t < t0 + w + 2; t++) this.set(side, t, z0 - 2, FRAME, 1); // peitoril
    if (bars) for (let t = t0 + 1; t < t0 + w; t += 3) for (let z = z0; z < z0 + h; z++) this.set(side, t, z, BAR, 1);
  }
  door(side, tCenter, kind = 'wood', w = 14) {
    const t0 = Math.round(tCenter - w / 2);
    const h = kind === 'steel' ? 40 : 34;
    for (let t = t0 - 1; t < t0 + w + 1; t++) for (let z = 0; z < h + 1; z++) {
      const edge = t === t0 - 1 || t === t0 + w || z === h;
      let c;
      if (edge) c = kind === 'wood' ? FRAME : [80, 84, 90];
      else if (kind === 'wood') c = (t - t0) % 5 === 0 ? mul(DOOR_WOOD, 0.8) : DOOR_WOOD;
      else if (kind === 'glass') c = (t - t0) === Math.floor(w / 2) ? [80, 84, 90] : ((t + z) % 8 < 2 ? GLASS_HI : GLASS);
      else c = z > h - 6 ? [110, 112, 116] : [26, 24, 22]; // porta de aço aberta (interior escuro)
      this.set(side, t, z, c);
    }
    if (kind === 'wood') this.set(side, t0 + w - 3, 16, [210, 190, 90], 1);
    if (kind === 'steel') for (let t = t0 - 1; t < t0 + w + 1; t++) for (let z = h + 1; z < h + 5; z++) this.set(side, t, z, [120, 122, 126], 1);
    // degrau
    for (let t = t0 - 1; t < t0 + w + 1; t++) this.set(side, t, 0, [150, 150, 146], 1);
    this.doors.push({ side, at: tCenter / T, kind });
  }
  windowsRow(side, floor, opts = {}) {
    const len = this.faceLen(side);
    const spacing = opts.spacing || 34;
    const w = opts.w || 12, h = opts.h || 16;
    const z0 = floor * FH + (opts.z || 14);
    const avoid = this.doors.filter((d) => d.side === side && floor === 0).map((d) => d.at * T);
    for (let t = 12; t + w < len - 8; t += spacing) {
      if (avoid.some((a) => Math.abs(t + w / 2 - a) < w / 2 + 14)) continue;
      this.window(side, t, z0, w, h, opts.bars ?? true);
    }
  }
  sign(side, str, tCenter, z, bg, fg, scale = 2) {
    const tw = textWidth(str, scale) + 8;
    const t0 = Math.round(tCenter - tw / 2);
    const hgt = 5 * scale + 6;
    for (let t = t0; t < t0 + tw; t++) for (let zz = z; zz < z + hgt; zz++) {
      const edge = zz === z || zz === z + hgt - 1;
      this.set(side, t, zz, edge ? mul(bg, 0.7) : bg, 1);
    }
    this.text(side, str, tCenter, z + 3, fg, 2, scale, true);
  }
  awning(side, tCenter, w, z, c1, c2, depth = 5) {
    const t0 = Math.round(tCenter - w / 2);
    for (let t = t0; t < t0 + w; t++) for (let d = 1; d <= depth; d++) {
      const zz = z - Math.floor(d * 0.7);
      const c = Math.floor((t - t0) / 4) % 2 ? c1 : c2;
      this.set(side, t, zz, c, d);
      this.set(side, t, zz + 1, c, d);
    }
  }
  roofHip(color = [176, 82, 48], o = 3, slope = 0.55, zBase = this.wallTop, x0 = 0, y0 = 0, x1 = this.W, y1 = this.D) {
    for (let x = x0 - o; x < x1 + o; x++) for (let y = y0 - o; y < y1 + o; y++) {
      const dist = Math.min(x - (x0 - o), x1 + o - 1 - x, y - (y0 - o), y1 + o - 1 - y);
      const h = zBase + Math.floor(dist * slope);
      const row = Math.floor(dist / 2.5);
      const hh = hash3(Math.floor((x + y) / 3), row, 0, 21);
      const c = row % 2 ? mul(color, 0.86 + hh * 0.08) : mul(color, 0.98 + hh * 0.08);
      this.p.set(x, y, h, c, 'base');
      this.p.set(x, y, h - 1, mul(color, 0.7), 'base');
    }
  }
  roofGable(color, o = 3, slope = 0.6, axis = 'x') {
    const { W, D } = this;
    const zb = this.wallTop;
    for (let x = -o; x < W + o; x++) for (let y = -o; y < D + o; y++) {
      const dist = axis === 'x' ? Math.min(y + o, D + o - 1 - y) : Math.min(x + o, W + o - 1 - x);
      const h = zb + Math.floor(dist * slope);
      const c = Math.floor(dist / 2) % 2 ? mul(color, 0.88) : color;
      this.p.set(x, y, h, c); this.p.set(x, y, h - 1, mul(color, 0.7));
    }
    // empenas
    const mat = materialFn(this.spec);
    if (axis === 'x') {
      for (let y = 0; y < D; y++) { const top = zb + Math.floor(Math.min(y + o, D + o - 1 - y) * slope) - 1; for (let z = zb; z < top; z++) { this.p.set(0, y, z, mat(y, z)); this.p.set(W - 1, y, z, mat(y, z)); } }
    } else {
      for (let x = 0; x < W; x++) { const top = zb + Math.floor(Math.min(x + o, W + o - 1 - x) * slope) - 1; for (let z = zb; z < top; z++) { this.p.set(x, 0, z, mat(x, z)); this.p.set(x, D - 1, z, mat(x, z)); } }
    }
  }
  laje(tank = true, parapet = 4, x0 = 0, y0 = 0, x1 = this.W, y1 = this.D, zb = this.wallTop) {
    for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) {
      const edge = x === x0 || y === y0 || x === x1 - 1 || y === y1 - 1;
      const h = hash3(Math.floor(x / 3), Math.floor(y / 3), 0, 5);
      this.p.set(x, y, zb, mul(CONCRETE, 0.85 + h * 0.15));
      if (edge) for (let z = zb + 1; z <= zb + parapet; z++) this.p.set(x, y, z, z === zb + parapet ? mul(CONCRETE, 1.05) : materialFn(this.spec)(x + y, z));
    }
    if (tank) {
      const cx = x1 - 12, cy = y0 + 12;
      this.p.shape(cx - 7, cy - 7, zb + 1, cx + 7, cy + 7, zb + 12, (x, y) => (x - cx) ** 2 + (y - cy) ** 2 < 36, (x, y, z) => (z === zb + 11 ? [70, 120, 200] : [56, 104, 186]));
    }
  }
  floorSlab(zb) { for (let x = 0; x < this.W; x++) for (let y = 0; y < this.D; y++) this.p.set(x, y, zb, CONCRETE); }
}

// ---------------- Catálogo ----------------
const PASTEL = {
  amarelo: [232, 208, 130], verde: [160, 200, 150], rosa: [228, 170, 170], azul: [150, 186, 214],
  branco: [232, 230, 222], creme: [226, 212, 180], lilas: [190, 170, 210], laranja: [230, 170, 110],
};

function casa(key, w, d, color, doorSide, roof = 'hip', floors = 1) {
  return { key, w, d, floors, color, interior: 'casa', build(b) {
    b.walls();
    const len = b.faceLen(doorSide);
    b.door(doorSide, Math.round(len * 0.35));
    for (const s of ['+x', '+y', '-x', '-y']) for (let f = 0; f < floors; f++) b.windowsRow(s, f);
    if (roof === 'hip') b.roofHip();
    else if (roof === 'laje') b.laje(true);
    else b.roofGable([150, 74, 46], 3, 0.6, b.W > b.D ? 'x' : 'y');
  } };
}

function barraco(key, w, d, wall, color, doorSide, floors, upper) {
  return { key, w, d, floors, wall, color, interior: 'casa', build(b) {
    if (floors === 1 || !upper) {
      b.walls();
      b.door(doorSide, Math.round(b.faceLen(doorSide) * 0.3), 'wood', 12);
      for (const s of ['+x', '+y', '-x', '-y']) for (let f = 0; f < floors; f++) b.windowsRow(s, f, { spacing: 30, w: 10, h: 12 });
      b.laje(true, 3);
    } else {
      b.wallTop = FH; b.walls(FH);
      b.door(doorSide, Math.round(b.faceLen(doorSide) * 0.3), 'wood', 12);
      for (const s of ['+x', '+y', '-x', '-y']) b.windowsRow(s, 0, { spacing: 30, w: 10, h: 12 });
      b.laje(false, 3);
      // segundo andar menor ("puxadinho")
      const [x0, y0, x1, y1] = upper.map((v) => v * T);
      b.walls(FH * 2, x0, y0, x1, y1, FH + 1);
      for (let x = x0 + 8; x < x1 - 12; x += 26) b.window('+y', x, FH + 14, 10, 12, true);
      b.laje(true, 3, x0, y0, x1, y1, FH * 2);
      b.wallTop = FH * 2;
    }
  } };
}

function loja(key, w, d, color, sign, signColors, doorSide = '+y', opts = {}) {
  return { key, w, d, floors: opts.floors || 1, color, interior: opts.interior || 'loja', build(b) {
    b.walls();
    const len = b.faceLen(doorSide);
    const dc = Math.round(len * (opts.doorAt || 0.5));
    b.door(doorSide, dc, opts.door || 'glass', opts.doorW || 22);
    // vitrines
    if (opts.vitrine !== false) for (const off of [-1, 1]) {
      const t = dc + off * (opts.doorW || 22) / 2 + off * 18 - (off < 0 ? 16 : 0);
      if (t > 6 && t + 16 < len - 6) b.window(doorSide, t, 8, 16, 22, false);
    }
    for (const s of ['+x', '+y', '-x', '-y']) {
      if (s !== doorSide) b.windowsRow(s, 0, { bars: true });
      for (let f = 1; f < (opts.floors || 1); f++) b.windowsRow(s, f, { bars: false });
    }
    if (opts.awning) b.awning(doorSide, dc, Math.min(len - 8, 70), 38, opts.awning[0], opts.awning[1]);
    b.sign(doorSide, sign, dc, (opts.floors || 1) > 1 ? FH - 4 : 40, signColors[0], signColors[1], opts.signScale || 2);
    if (opts.roof === 'hip') b.roofHip(); else b.laje(opts.tank ?? false, 6);
    if (opts.extra) opts.extra(b);
  } };
}

export const BUILDINGS = [
  casa('casa_amarela', 8, 7, PASTEL.amarelo, '+y'),
  casa('casa_verde', 7, 8, PASTEL.verde, '+x'),
  casa('casa_rosa', 9, 7, PASTEL.rosa, '+y', 'gable'),
  casa('casa_azul', 8, 8, PASTEL.azul, '+x', 'laje'),
  casa('casa_creme', 8, 7, PASTEL.creme, '-y'),
  casa('casa_lilas', 7, 8, PASTEL.lilas, '-x'),
  casa('sobrado_branco', 8, 8, PASTEL.branco, '+y', 'hip', 2),
  casa('sobrado_laranja', 8, 8, PASTEL.laranja, '+x', 'laje', 2),
  barraco('barraco_a', 5, 5, 'brick', null, '+y', 1),
  barraco('barraco_b', 6, 5, 'brick', null, '+x', 2, [0, 0, 4, 5]),
  barraco('barraco_c', 5, 6, 'plaster', [150, 186, 200], '+y', 2, [1, 0, 5, 4]),
  barraco('barraco_d', 5, 5, 'plaster', [214, 196, 120], '-y', 1),
  barraco('barraco_e', 6, 6, 'brick', null, '+y', 2, [0, 2, 6, 6]),
  loja('mercado', 14, 10, PASTEL.branco, 'MERCADO VALE', [[200, 40, 40], [250, 240, 220]], '+y', { awning: [[200, 40, 40], [240, 240, 236]], doorW: 30, tank: true }),
  loja('lanchonete', 8, 7, [236, 200, 90], 'LANCHONETE', [[40, 120, 60], [250, 240, 200]], '+y', { awning: [[40, 130, 60], [240, 220, 80]] }),
  loja('padaria', 8, 7, PASTEL.creme, 'PADARIA', [[150, 90, 40], [250, 236, 200]], '+x', { awning: [[150, 90, 40], [240, 230, 210]] }),
  loja('loja_roupas', 8, 8, PASTEL.rosa, 'MODAS', [[60, 50, 110], [250, 240, 250]], '+y', { awning: [[60, 50, 110], [230, 200, 230]] }),
  loja('farmacia', 7, 7, PASTEL.branco, 'FARMACIA', [[30, 140, 80], [250, 250, 250]], '+x', {}),
  loja('oficina', 10, 9, [180, 180, 176], 'OFICINA', [[30, 60, 130], [250, 220, 60]], '+y', { door: 'steel', doorW: 44, vitrine: false, interior: 'oficina' }),
  loja('posto_loja', 6, 5, PASTEL.branco, 'CONVENIENCIA', [[30, 120, 70], [250, 250, 250]], '+y', { signScale: 1 }),
  loja('concessionaria', 12, 10, [210, 214, 220], 'AUTOS VALE', [[30, 30, 36], [240, 200, 40]], '+y', { doorW: 30, interior: 'concessionaria' }),
  loja('hospital', 16, 12, PASTEL.branco, 'HOSPITAL', [[200, 30, 30], [255, 255, 255]], '+y', { floors: 2, doorW: 30, interior: 'hospital', extra(b) {
    // cruz vermelha na fachada
    for (let t = -6; t < 6; t++) for (let z = -2; z < 2; z++) { b.set('+x', b.D / 2 + t, FH + 22 + z, [210, 30, 30], 1); b.set('+x', b.D / 2 + z, FH + 22 + t, [210, 30, 30], 1); }
  } }),
  loja('delegacia', 12, 10, [176, 190, 206], 'DELEGACIA', [[30, 50, 100], [250, 250, 250]], '+y', { floors: 2, doorW: 22, interior: 'delegacia' }),
  { key: 'igreja', w: 10, d: 14, floors: 2, color: PASTEL.branco, interior: null, build(b) {
    b.walls();
    b.door('+y', b.W / 2, 'wood', 18);
    for (const s of ['+x', '-x']) b.windowsRow(s, 0, { h: 30, z: 20, bars: false, spacing: 40 });
    b.roofGable([150, 74, 46], 3, 0.7, 'y');
    // torre
    const tx0 = b.W / 2 - 16, tx1 = b.W / 2 + 16, ty0 = b.D - 34, ty1 = b.D;
    b.walls(200, tx0, ty0 + 2, tx1, ty1 + 2, 0);
    for (let x = b.W / 2 - 9; x < b.W / 2 + 9; x++) for (let z = 0; z < 40; z++) {
      const arch = z > 34 && Math.abs(x + 0.5 - b.W / 2) > 9 - (z - 34) * 1.5;
      b.p.set(x, ty1 + 1, z, arch ? [232, 230, 222] : (x === b.W / 2 || z === 39 ? [80, 50, 30] : DOOR_WOOD));
    }
    for (let x = tx0 + 9; x < tx0 + 23; x++) for (let z = 150; z < 172; z++) b.p.set(x, ty1 + 2, z, z > 168 || x === tx0 + 9 || x === tx0 + 22 ? FRAME : [30, 30, 34]);
    b.p.box(tx0 + 14, ty1 + 2, 150, tx0 + 18, ty1 + 3, 162, [200, 170, 60]);
    b.roofHip([150, 74, 46], 2, 0.9, 200, tx0, ty0 + 2, tx1, ty1 + 2);
    const cx = b.W / 2, cy = ty0 + 19;
    b.p.box(cx, cy, 214, cx + 1, cy + 1, 234, [220, 200, 80]);
    b.p.box(cx - 5, cy, 226, cx + 6, cy + 1, 228, [220, 200, 80]);
    b.wallTop = 200;
  } },
  { key: 'predio', w: 10, d: 10, floors: 4, color: [200, 190, 170], interior: null, build(b) {
    b.walls();
    b.door('+y', 40, 'glass', 18);
    for (const s of ['+x', '+y', '-x', '-y']) for (let f = 0; f < 4; f++) b.windowsRow(s, f, { spacing: 32, bars: f === 0 });
    // varandas
    for (let f = 1; f < 4; f++) for (let t = 92; t < 150; t++) for (let o = 1; o < 6; o++) { b.set('+y', t, f * FH, [190, 190, 186], o); if (o === 5) for (let z = 1; z < 8; z++) if (t % 3 === 0 || z === 7) b.set('+y', t, f * FH + z, [150, 154, 160], o); }
    b.laje(true, 5);
  } },
  { key: 'posto_cobertura', w: 10, d: 8, floors: 1, color: PASTEL.branco, solid: false, interior: null, build(b) {
    const { W, D } = b;
    const pil = [[24, 24], [W - 28, 24], [24, D - 28], [W - 28, D - 28]];
    for (const [x, y] of pil) b.p.box(x, y, 0, x + 4, y + 4, 70, [230, 230, 226]);
    b.colliders = pil.map(([x, y]) => ({ x: x / T, y: y / T, w: 4 / T, h: 4 / T }));
    for (let x = 0; x < W; x++) for (let y = 0; y < D; y++) {
      const edge = x < 2 || y < 2 || x >= W - 2 || y >= D - 2;
      b.p.set(x, y, 70, edge ? [30, 130, 70] : [240, 240, 236]);
      if (edge) for (let z = 71; z < 80; z++) b.p.set(x, y, z, z > 77 ? [250, 210, 40] : [30, 130, 70]);
    }
    b.text('+y', 'POSTO VALE', W / 2, 72, [250, 250, 250], 1, 1, true);
    b.text('+x', 'POSTO VALE', D / 2, 72, [250, 250, 250], 1, 1, true);
    for (let x = 4; x < W - 4; x += 8) b.p.set(x, D / 2, 69, [250, 250, 230], 'base', true);
    b.wallTop = 70;
  } },
  { key: 'casa_fazenda', w: 10, d: 8, floors: 1, color: PASTEL.branco, interior: 'casa', build(b) {
    b.walls();
    b.door('+y', 50, 'wood');
    for (const s of ['+x', '+y', '-x', '-y']) b.windowsRow(s, 0, { bars: false });
    // varanda com pilares
    for (let x = 0; x < b.W; x++) for (let o = 1; o < 14; o++) b.set('+y', x, 0, [170, 120, 80], o);
    for (const x of [2, b.W / 2, b.W - 3]) for (let z = 0; z < 40; z++) b.set('+y', x, z, [120, 80, 50], 13);
    b.roofHip([150, 74, 46], 4);
  } },
  { key: 'celeiro', w: 10, d: 12, floors: 1, wall: 'wood', color: [160, 52, 40], interior: null, build(b) {
    b.walls(60);
    b.wallTop = 60;
    // portão grande
    for (let t = 50; t < 110; t++) for (let z = 0; z < 50; z++) b.set('+x', t, z, (t + z) % 10 < 2 || z === 49 ? [240, 236, 226] : [130, 40, 30]);
    b.roofGable([120, 124, 130], 4, 0.65, 'y');
  } },
];

// Interiores: apenas as paredes do fundo (-x e -y), em corte, como em jogos isométricos de simulação
function interior(key, w, d, color, windows = true) {
  return { key, w, d, floors: 1, color, solid: false, interior: null, build(b) {
    const mat = materialFn({ color });
    for (let z = 0; z < FH; z++) {
      for (let x = -1; x < b.W; x++) b.p.set(x, -1, z, z > FH - 3 ? [240, 238, 230] : mat(x, z));
      for (let y = -1; y < b.D; y++) b.p.set(-1, y, z, z > FH - 3 ? [240, 238, 230] : mat(y, z));
    }
    // rodapé de madeira
    for (let x = 0; x < b.W; x++) for (let z = 0; z < 3; z++) b.p.set(x, 0, z, [110, 76, 46]);
    for (let y = 0; y < b.D; y++) for (let z = 0; z < 3; z++) b.p.set(0, y, z, [110, 76, 46]);
    if (windows) {
      for (let t = 24; t < b.W - 24; t += 48) for (let x = t; x < t + 16; x++) for (let z = 14; z < 32; z++) b.p.set(x, 0, z, x === t || x === t + 15 || z === 14 || z === 31 ? FRAME : (x + z) % 9 < 2 ? [190, 220, 240] : [150, 196, 230], 'base', true);
      for (let t = 24; t < b.D - 24; t += 48) for (let y = t; y < t + 16; y++) for (let z = 14; z < 32; z++) b.p.set(0, y, z, y === t || y === t + 15 || z === 14 || z === 31 ? FRAME : (y + z) % 9 < 2 ? [190, 220, 240] : [150, 196, 230], 'base', true);
    }
  } };
}
BUILDINGS.push(
  interior('int_casa', 10, 8, [226, 214, 180]),
  interior('int_loja', 12, 10, [236, 236, 230]),
  interior('int_oficina', 12, 10, [170, 170, 166], false),
  interior('int_servico', 12, 10, [210, 222, 232]),
);

export function buildBuilding(spec) {
  const b = new Builder(spec);
  spec.build(b);
  return { part: b.p, doors: b.doors, colliders: b.colliders, maxZ: b.wallTop + 80 };
}

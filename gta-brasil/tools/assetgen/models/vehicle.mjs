// Veículos brasileiros genéricos (sem marcas), modelados em voxels, frente para +x.
// Camadas: base (pneus, vidros, faróis, para-choques, sombra), paint (tingível), lights (giroflex).
import { Part } from '../lib/voxel.mjs';
import { writeText, textWidth } from '../lib/font.mjs';

const PAINT = [236, 236, 236];
const PAINT_DARK = [196, 196, 196];
const GLASS = [52, 70, 92];
const GLASS_HI = [120, 150, 175];
const TIRE = [30, 30, 33];
const RIM = [150, 152, 158];
const BUMPER = [48, 48, 54];
const HEAD = [250, 246, 214];
const TAIL = [200, 28, 30];
const GRILL = [28, 28, 32];
const CHROME = [170, 172, 180];

export const VEHICLE_SPECS = {
  popular: { label: 'Popular (hatch)', L: 60, W: 26, wheelR: 5, wheelX: 19, belt: 12, roof: 22, front: 13, rear: -27, slopeF: 0.9, slopeR: 0.35, hood: 'hatch' },
  sedan: { label: 'Sedã', L: 72, W: 28, wheelR: 5, wheelX: 23, belt: 12, roof: 22, front: 11, rear: -18, slopeF: 1.0, slopeR: 0.9, hood: 'sedan' },
  suv: { label: 'SUV', L: 72, W: 30, wheelR: 6, wheelX: 23, belt: 15, roof: 28, front: 14, rear: -33, slopeF: 0.75, slopeR: 0.1, hood: 'suv' },
  pickup: { label: 'Caminhonete', L: 82, W: 30, wheelR: 6, wheelX: 27, belt: 15, roof: 27, front: 18, rear: -6, slopeF: 0.75, slopeR: 0.05, hood: 'pickup' },
  police: { label: 'Viatura', L: 72, W: 28, wheelR: 5, wheelX: 23, belt: 12, roof: 22, front: 11, rear: -18, slopeF: 1.0, slopeR: 0.9, hood: 'sedan', police: true },
  taxi: { label: 'Táxi', L: 60, W: 26, wheelR: 5, wheelX: 19, belt: 12, roof: 22, front: 13, rear: -27, slopeF: 0.9, slopeR: 0.35, hood: 'hatch', taxi: true },
  truck: { label: 'Caminhão', L: 118, W: 38, wheelR: 8, wheelX: 40, belt: 20, roof: 40, truck: true },
};

function wheel(p, wx, wy0, wy1, r) {
  for (let x = Math.floor(wx - r); x < wx + r; x++)
    for (let z = 0; z < 2 * r; z++)
      for (let y = wy0; y < wy1; y++) {
        const d = Math.hypot(x + 0.5 - wx, z + 0.5 - r);
        if (d > r) continue;
        const outer = y === wy0 || y === wy1 - 1;
        p.set(x, y, z, outer && d < r * 0.55 ? RIM : TIRE, 'base');
      }
}

function carveWell(p, wx, r, W) {
  p.carve(Math.floor(wx - r - 2), -W, 0, Math.ceil(wx + r + 2), W, 2 * r + 2,
    (x, y, z) => Math.hypot(x - wx, z - r) < r + 1.6);
}

export function buildVehicle(name) {
  const s = VEHICLE_SPECS[name];
  if (s.truck) return buildTruck(s);
  const p = new Part(name, { noise: 0.015, samples: 3 });
  const L = s.L, W = s.W, hw = W / 2;
  const xf = L / 2, xr = -L / 2;
  const bottom = 3;
  const round = 4;
  const inFoot = (x, y, inset = 0) => {
    const ax = Math.abs(x), ay = Math.abs(y);
    const ex = L / 2 - inset, ey = hw - inset;
    if (ax > ex || ay > ey) return false;
    const cx = ax - (ex - round), cy = ay - (ey - round);
    if (cx > 0 && cy > 0 && Math.hypot(cx, cy) > round) return false;
    return true;
  };
  // carroceria inferior
  const beltAt = (x) => {
    let b = s.belt;
    if (s.hood === 'pickup' && x < s.rear) b = s.belt; // laterais da caçamba
    if (x > xf - 4) b -= (x - (xf - 4)) * 0.6; // nariz arredondado
    return b;
  };
  p.shape(xr, -hw, bottom, xf, hw, s.belt + 1, (x, y, z) => inFoot(x, y) && z < beltAt(x) && !(z < bottom + 1.2 && !inFoot(x, y, 1)), PAINT, 'paint');
  // caçamba da caminhonete (oca)
  if (s.hood === 'pickup') {
    p.carve(xr + 2, -hw + 2, s.belt - 6, s.rear - 1, hw - 2, s.belt + 1);
    p.box(xr + 2, -hw + 2, s.belt - 7, s.rear - 1, hw - 2, s.belt - 6, [70, 70, 74], 'base');
  }
  // cabine
  const cabFront = (z) => s.front - (z - s.belt) * s.slopeF;
  const cabRear = (z) => s.rear + (z - s.belt) * s.slopeR;
  const cabHalf = (z) => hw - 1 - (z - s.belt) * 0.12;
  const pillarB = Math.round((s.front + s.rear) / 2 + 2);
  p.shape(xr, -hw, s.belt, xf, hw, s.roof + 1, (x, y, z) => {
    if (z > s.roof) return false;
    return x > cabRear(z) && x < cabFront(z) && Math.abs(y) < cabHalf(z);
  }, (x, y, z) => {
    if (z >= s.roof - 1) return PAINT;
    if (z <= s.belt) return PAINT;
    const front = x + 1.6 > cabFront(z + 0.5);
    const rear = x - 1.6 < cabRear(z + 0.5);
    const side = Math.abs(y + 0.5) + 1.3 > cabHalf(z + 0.5);
    if (front) return (y + z) % 7 === 0 ? GLASS_HI : GLASS;
    if (rear) return GLASS;
    if (side) {
      if (Math.abs(x - pillarB) < 1.5) return PAINT_DARK;
      if (x < s.rear + 4 + (z - s.belt) * s.slopeR && s.hood !== 'suv') return PAINT;
      return (x - z) % 9 === 0 ? GLASS_HI : GLASS;
    }
    return GLASS;
  }, 'paint');
  // vidros vão para a camada base (não são tingidos)
  for (const v of p.vox.values()) if (v.c === GLASS || v.c === GLASS_HI) v.l = 'base';
  // caixas de roda e rodas
  for (const wx of [s.wheelX, -s.wheelX]) carveWell(p, wx, s.wheelR, W);
  for (const wx of [s.wheelX, -s.wheelX]) {
    wheel(p, wx, Math.floor(-hw), Math.floor(-hw) + 3, s.wheelR);
    wheel(p, wx, Math.ceil(hw) - 3, Math.ceil(hw), s.wheelR);
  }
  // para-choques
  p.shape(xf - 2, -hw + 1, bottom, xf + 1, hw - 1, bottom + 3, (x, y) => inFoot(x - 1, y, 0), BUMPER);
  p.shape(xr - 1, -hw + 1, bottom, xr + 2, hw - 1, bottom + 3, (x, y) => inFoot(x + 1, y, 0), BUMPER);
  // faróis e lanternas
  const fz = Math.round(beltAt(xf - 1)) - 3;
  p.paint(Math.floor(xf) - 2, -hw, fz, Math.ceil(xf) + 1, -hw + 6, fz + 2, HEAD, 'base', true);
  p.paint(Math.floor(xf) - 2, hw - 6, fz, Math.ceil(xf) + 1, hw, fz + 2, HEAD, 'base', true);
  p.paint(Math.floor(xf) - 1, -hw + 7, fz - 1, Math.ceil(xf) + 1, hw - 7, fz + 2, GRILL, 'base');
  const tz = s.belt - 3;
  p.paint(xr - 1, -hw, tz, xr + 2, -hw + 5, tz + 2, TAIL, 'base', true);
  p.paint(xr - 1, hw - 5, tz, xr + 2, hw, tz + 2, TAIL, 'base', true);
  // placa Mercosul (branca com faixa azul)
  p.paint(xr - 1, -3, tz - 3, xr + 1, 3, tz - 1, [235, 235, 235], 'base');
  p.paint(xr - 1, -3, tz - 2, xr + 1, 3, tz - 1, [40, 70, 160], 'base');
  // retrovisores e maçanetas
  const mx = Math.round(cabFront(s.belt + 2)) - 1;
  p.box(mx, -hw - 1, s.belt + 1, mx + 2, -hw + 1, s.belt + 3, PAINT, 'paint');
  p.box(mx, hw - 1, s.belt + 1, mx + 2, hw + 1, s.belt + 3, PAINT, 'paint');
  for (const hx of [pillarB + 4, pillarB - 9]) {
    p.paint(hx, -hw, s.belt - 2, hx + 2, -hw + 1, s.belt - 1, CHROME, 'base');
    p.paint(hx, hw - 1, s.belt - 2, hx + 2, hw, s.belt - 1, CHROME, 'base');
  }
  // vinco da porta
  p.paint(pillarB, -hw, bottom + 2, pillarB + 1, hw, s.belt, PAINT_DARK, 'paint');
  if (s.police) {
    // faixa azul e "POLICIA" nas portas, giroflex no teto
    p.paint(xr, -hw, s.belt - 5, xf, -hw + 1, s.belt - 4, [30, 60, 150], 'base');
    p.paint(xr, hw - 1, s.belt - 5, xf, hw, s.belt - 4, [30, 60, 150], 'base');
    const t = 'POLICIA', tw = textWidth(t);
    writeText(p, t, [pillarB + Math.floor(tw / 2), -hw - 1, bottom + 2], [-1, 0], [25, 40, 110]);
    writeText(p, t, [pillarB - Math.floor(tw / 2), Math.ceil(hw), bottom + 2], [1, 0], [25, 40, 110]);
    const rz = s.roof + 1;
    p.box(-3, -8, rz, 2, 8, rz + 2, [235, 235, 235], 'lights', true);
    p.box(-3, -1, rz, 2, 1, rz + 2, [60, 60, 60], 'base');
  }
  if (s.taxi) {
    const rz = s.roof + 1;
    p.box(-5, -9, rz, 2, 9, rz + 6, [240, 200, 40], 'base', true);
    writeText(p, 'TAXI', [2, 7, rz], [0, -1], [30, 30, 30], 'base');
    writeText(p, 'TAXI', [-6, -7, rz], [0, 1], [30, 30, 30], 'base');
  }
  return p;
}

function buildTruck(s) {
  const p = new Part('truck', { noise: 0.015, samples: 3 });
  const L = s.L, W = s.W, hw = W / 2;
  const xf = L / 2, xr = -L / 2;
  const cabL = 26;
  // chassi
  p.box(xr + 2, -hw + 4, 6, xf - 2, hw - 4, 10, [40, 40, 44], 'base');
  // cabine (pintura)
  p.shape(xf - cabL, -hw, 8, xf, hw, s.roof + 2, (x, y, z) => {
    if (x > xf - 1 - Math.max(0, z - (s.roof - 6)) * 0.6) return false;
    return true;
  }, (x, y, z) => {
    const fr = x >= xf - 3 - Math.max(0, z - (s.roof - 6)) * 0.6;
    if (z > s.belt + 2 && z < s.roof - 1 && fr) return GLASS;
    if (z > s.belt + 4 && z < s.roof - 2 && Math.abs(y + 0.5) > hw - 1.5 && x > xf - 14) return GLASS;
    return PAINT;
  }, 'paint');
  for (const v of p.vox.values()) if (v.c === GLASS) v.l = 'base';
  p.paint(xf - 2, -hw + 2, 11, xf + 1, hw - 2, 17, GRILL, 'base');
  p.paint(xf - 2, -hw, 11, xf + 1, -hw + 5, 14, HEAD, 'base', true);
  p.paint(xf - 2, hw - 5, 11, xf + 1, hw, 14, HEAD, 'base', true);
  p.box(xf - 1, -hw, 6, xf + 1, hw, 9, BUMPER);
  // baú
  const bx1 = xf - cabL - 2;
  p.box(xr, -hw, 10, bx1, hw, s.roof + 6, (x, y, z) => {
    if (z === 10) return [90, 90, 96];
    if ((x - xr) % 12 === 0) return [205, 208, 212];
    return [226, 228, 232];
  }, 'base');
  p.paint(xr, -hw, 13, xr + 1, -hw + 4, 15, TAIL, 'base', true);
  p.paint(xr, hw - 4, 13, xr + 1, hw, 15, TAIL, 'base', true);
  writeText(p, 'TRANSPORTES VALE', [bx1 - 8, -hw - 1, 26], [-1, 0], [40, 90, 60]);
  writeText(p, 'TRANSPORTES VALE', [xr + 8, Math.ceil(hw), 26], [1, 0], [40, 90, 60]);
  for (const wx of [s.wheelX, -s.wheelX + 10, -s.wheelX - 8]) carveWell(p, wx, s.wheelR, W);
  for (const wx of [s.wheelX, -s.wheelX + 10, -s.wheelX - 8]) {
    wheel(p, wx, -hw, -hw + 4, s.wheelR);
    wheel(p, wx, hw - 4, hw, s.wheelR);
  }
  return p;
}

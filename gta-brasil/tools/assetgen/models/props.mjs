// Objetos urbanos e móveis. Origem (0,0,0) = ponto no chão que o jogo usa como âncora/profundidade.
import { Part } from '../lib/voxel.mjs';
import { hash3 } from '../lib/image.mjs';
import { writeText } from '../lib/font.mjs';

const CONCRETE = [168, 166, 160], METAL = [90, 94, 100], DARK = [40, 42, 46];
const WOOD = [128, 88, 54], WOOD_D = [98, 66, 40];
const leaf = (s) => (x, y, z) => {
  const h = hash3(x, y, z, s);
  if (h < 0.12) return null;
  const t = 0.8 + (z % 6) * 0.03 + h * 0.25;
  return [58 * t, 108 * t, 44 * t];
};

function blob(p, cx, cy, cz, r, color) {
  p.shape(Math.floor(cx - r), Math.floor(cy - r), Math.floor(cz - r), Math.ceil(cx + r), Math.ceil(cy + r), Math.ceil(cz + r),
    (x, y, z) => ((x - cx) ** 2 + (y - cy) ** 2 + ((z - cz) * 1.25) ** 2) < r * r * (0.85 + hash3(Math.floor(x), Math.floor(y), Math.floor(z), 5) * 0.3), color);
}

function cyl(p, cx, cy, z0, z1, r, color, layer = 'base') {
  p.shape(Math.floor(cx - r), Math.floor(cy - r), z0, Math.ceil(cx + r), Math.ceil(cy + r), z1,
    (x, y) => (x - cx) ** 2 + (y - cy) ** 2 < r * r, color, layer);
}

export const PROPS = {
  tree_mango: { collide: { r: 0.35 }, build() {
    const p = new Part('tree', { noise: 0.06, samples: 2 });
    cyl(p, 0, 0, 0, 26, 2.2, (x, y, z) => (z % 5 === 0 ? [92, 66, 44] : [112, 80, 54]));
    p.box(0, -1, 18, 8, 1, 20, [104, 74, 50]);
    p.box(-7, -1, 20, 0, 1, 22, [104, 74, 50]);
    blob(p, 0, 0, 34, 13, leaf(1));
    blob(p, 8, 4, 30, 9, leaf(2));
    blob(p, -8, -3, 31, 9, leaf(3));
    blob(p, 3, -8, 37, 8, leaf(4));
    blob(p, -3, 8, 38, 8, leaf(5));
    return p;
  } },
  tree_ipe: { collide: { r: 0.3 }, build() { // ipê amarelo
    const p = new Part('ipe', { noise: 0.06, samples: 2 });
    cyl(p, 0, 0, 0, 30, 1.8, [104, 78, 58]);
    p.box(0, 0, 24, 7, 1, 26, [104, 78, 58]);
    const flower = (s) => (x, y, z) => { const h = hash3(x, y, z, s); if (h < 0.15) return null; return h > 0.85 ? [150, 130, 40] : [236, 196, 40].map((c) => c * (0.85 + h * 0.2)); };
    blob(p, 0, 0, 38, 11, flower(1));
    blob(p, 7, 3, 34, 7, flower(2));
    blob(p, -6, -4, 35, 7, flower(3));
    return p;
  } },
  palm: { collide: { r: 0.25 }, build() {
    const p = new Part('palm', { noise: 0.05, samples: 2 });
    for (let z = 0; z < 58; z++) {
      const ox = Math.sin(z / 30) * 4;
      cyl(p, ox, 0, z, z + 1, z < 4 ? 2.4 : 1.7, z % 3 === 0 ? [120, 100, 70] : [150, 126, 90]);
    }
    const tx = Math.sin(58 / 30) * 4;
    for (let a = 0; a < 7; a++) {
      const ang = a / 7 * Math.PI * 2 + 0.3;
      for (let t = 0; t < 18; t++) {
        const x = tx + Math.cos(ang) * t, y = Math.sin(ang) * t;
        const z = 58 + t * 0.6 - t * t * 0.07;
        const w = t < 3 ? 1 : 2 - t / 18;
        p.shape(Math.floor(x - 2), Math.floor(y - 2), Math.floor(z), Math.ceil(x + 2), Math.ceil(y + 2), Math.floor(z) + 1,
          (xx, yy) => Math.hypot(xx - x, yy - y) < w + 0.4, [70, 128, 52].map((c) => c * (0.85 + (t % 3) * 0.08)));
      }
    }
    blob(p, tx, 0, 57, 2.6, [96, 80, 50]);
    return p;
  } },
  bush: { collide: { r: 0.3 }, build() {
    const p = new Part('bush', { noise: 0.08, samples: 2 });
    blob(p, 0, 0, 5, 7, leaf(7));
    blob(p, 4, 3, 4, 5, leaf(8));
    return p;
  } },
  hedge_x: { collide: { w: 1, h: 0.4 }, build() {
    const p = new Part('hedge', { noise: 0.08, samples: 2 });
    p.box(-8, -3, 0, 8, 3, 9, leaf(9));
    return p;
  } },
  poste: { collide: { r: 0.12 }, build() {
    const p = new Part('poste', { noise: 0.04, samples: 3 });
    p.box(-1, -1, 0, 2, 2, 74, (x, y, z) => (z < 3 ? [130, 128, 122] : CONCRETE));
    p.box(0, 0, 70, 12, 1, 72, METAL);
    p.box(9, -1, 67, 15, 2, 70, [210, 214, 200], 'base', true);
    p.box(-2, -2, 60, 3, 3, 62, DARK); // transformador / fiação
    return p;
  } },
  orelhao: { collide: { r: 0.18 }, build() { // telefone público
    const p = new Part('orelhao', { noise: 0.03, samples: 3 });
    p.box(-1, -1, 0, 1, 1, 30, METAL);
    const cx = 2, cz = 32;
    p.shape(-6, -7, 20, 8, 7, 42, (x, y, z) => {
      const d = Math.hypot((x - cx) * 0.9, y, (z - cz) * 0.8);
      return d < 9 && d > 7 && x < cx + 3;
    }, (x, y, z) => (z > 38 ? [230, 120, 40] : [240, 140, 50]));
    p.box(-2, -2, 26, 1, 2, 33, [40, 70, 160]);
    p.box(0, -1, 28, 2, 1, 31, DARK);
    return p;
  } },
  bench_x: { collide: { w: 1.1, h: 0.4 }, build() {
    const p = new Part('bench', { noise: 0.05, samples: 3 });
    p.box(-9, -3, 5, 9, 3, 6, WOOD);
    p.box(-9, -4, 6, 9, -3, 12, WOOD_D);
    for (const x of [-8, 7]) p.box(x, -3, 0, x + 1, 3, 5, DARK);
    return p;
  } },
  bench_y: { collide: { w: 0.4, h: 1.1 }, build() {
    const p = new Part('bench', { noise: 0.05, samples: 3 });
    p.box(-3, -9, 5, 3, 9, 6, WOOD);
    p.box(-4, -9, 6, -3, 9, 12, WOOD_D);
    for (const y of [-8, 7]) p.box(-3, y, 0, 3, y + 1, 5, DARK);
    return p;
  } },
  lixeira: { collide: { r: 0.15 }, build() {
    const p = new Part('lixeira', { noise: 0.04, samples: 3 });
    p.box(0, 0, 0, 1, 1, 10, METAL);
    cyl(p, 0.5, 0.5, 8, 18, 3.2, [230, 120, 30]);
    p.carve(-3, -3, 15, 4, 4, 18, (x, y) => (x - 0.5) ** 2 + (y - 0.5) ** 2 < 4);
    return p;
  } },
  hidrante: { collide: { r: 0.12 }, build() {
    const p = new Part('hidrante', { noise: 0.04, samples: 3 });
    cyl(p, 0.5, 0.5, 0, 11, 2.2, [200, 40, 36]);
    cyl(p, 0.5, 0.5, 11, 13, 1.6, [220, 190, 60]);
    p.box(-2, 0, 6, 3, 1, 8, [200, 40, 36]);
    return p;
  } },
  ponto_onibus: { collide: { w: 2, h: 0.5 }, build() {
    const p = new Part('bus', { noise: 0.03, samples: 3 });
    for (const x of [-15, 14]) p.box(x, -5, 0, x + 1, -4, 36, METAL);
    p.box(-17, -7, 36, 18, 5, 38, [60, 110, 160]);
    p.box(-15, -5, 10, 15, -4, 34, [140, 170, 190]);
    p.box(-12, -3, 7, 12, 1, 8, [150, 150, 150]);
    for (const x of [-11, 10]) p.box(x, -3, 0, x + 1, 1, 7, DARK);
    writeText(p, 'ONIBUS', [-10, 5, 31], [1, 0], [240, 240, 240], 'base');
    return p;
  } },
  placa_pare: { collide: { r: 0.08 }, build() {
    const p = new Part('pare', { noise: 0.02, samples: 3 });
    p.box(0, 0, 0, 1, 1, 34, METAL);
    p.shape(1, -5, 30, 2, 6, 41, (x, y, z) => Math.abs(y - 0.5) + Math.abs(z - 35.5) * 0.6 < 6.4, [200, 30, 34]);
    writeText(p, 'PARE', [2, 4, 33], [0, -1], [245, 245, 245]);
    return p;
  } },
  bomba: { collide: { w: 0.5, h: 0.8 }, build() { // bomba de combustível
    const p = new Part('bomba', { noise: 0.03, samples: 3 });
    p.box(-4, -6, 0, 4, 6, 2, [120, 120, 120]);
    p.box(-3, -5, 2, 3, 5, 26, [236, 236, 236]);
    p.box(-3, -5, 20, 3, 5, 26, [30, 120, 70]);
    p.box(3, -3, 12, 4, 3, 18, [30, 34, 40]);
    p.box(3, -2, 14, 4, 2, 17, [120, 230, 140], 'base', true);
    p.box(3, 3, 6, 5, 4, 12, DARK);
    return p;
  } },
  cacamba: { collide: { w: 1.1, h: 0.6 }, build() {
    const p = new Part('cacamba', { noise: 0.05, samples: 3 });
    p.shape(-9, -5, 0, 9, 5, 12, (x, y, z) => Math.abs(x) < 6 + z * 0.25, [220, 170, 30]);
    p.carve(-8, -4, 3, 8, 4, 12, (x, y, z) => Math.abs(x) < 5 + z * 0.25 && Math.abs(y) < 4);
    p.box(-6, -4, 2, 6, 4, 8, (x, y, z) => [[120, 100, 80], [90, 90, 90], [150, 120, 90]][Math.floor(hash3(x, y, z, 2) * 3)]);
    return p;
  } },
  cerca_x: { collide: { w: 1, h: 0.15 }, build() {
    const p = new Part('cerca', { noise: 0.06, samples: 3 });
    for (const x of [-8, 7]) p.box(x, 0, 0, x + 1, 1, 16, WOOD_D);
    p.box(-8, 0, 6, 8, 1, 8, WOOD);
    p.box(-8, 0, 12, 8, 1, 14, WOOD);
    return p;
  } },
  cerca_y: { collide: { w: 0.15, h: 1 }, build() {
    const p = new Part('cerca', { noise: 0.06, samples: 3 });
    for (const y of [-8, 7]) p.box(0, y, 0, 1, y + 1, 16, WOOD_D);
    p.box(0, -8, 6, 1, 8, 8, WOOD);
    p.box(0, -8, 12, 1, 8, 14, WOOD);
    return p;
  } },
  mesa_bar: { collide: { r: 0.35 }, build() { // mesa de bar de plástico com guarda-sol
    const p = new Part('mesa', { noise: 0.03, samples: 3 });
    const Y = [236, 200, 40], R = [200, 40, 40];
    p.box(-4, -4, 10, 4, 4, 11, Y);
    for (const [x, y] of [[-3, -3], [2, -3], [-3, 2], [2, 2]]) p.box(x, y, 0, x + 1, y + 1, 10, Y);
    for (const [x, y] of [[-9, -2], [6, -2]]) { p.box(x, y, 5, x + 4, y + 4, 6, R); p.box(x + (x < 0 ? 0 : 3), y, 6, x + (x < 0 ? 1 : 4), y + 4, 11, R); for (const [a, b] of [[0, 0], [3, 0], [0, 3], [3, 3]]) p.box(x + a, y + b, 0, x + a + 1, y + b + 1, 5, R); }
    p.box(0, 0, 11, 1, 1, 30, [220, 220, 220]);
    p.shape(-12, -12, 26, 13, 13, 32, (x, y, z) => { const d = Math.hypot(x - 0.5, y - 0.5); return d < 12 && Math.abs(z - (31 - d * 0.4)) < 0.8; },
      (x, y) => ((Math.floor(Math.atan2(y - 0.5, x - 0.5) / (Math.PI / 4)) & 1) ? [240, 240, 236] : [220, 50, 40]));
    return p;
  } },
  vaso: { collide: { r: 0.2 }, build() {
    const p = new Part('vaso', { noise: 0.05, samples: 3 });
    p.box(-4, -4, 0, 4, 4, 6, [170, 100, 70]);
    blob(p, 0, 0, 9, 5, (x, y, z) => (hash3(x, y, z, 3) > 0.85 ? [220, 60, 90] : leaf(11)(x, y, z)));
    return p;
  } },
  trave_y: { collide: { w: 0.3, h: 0.3 }, build() { // trave de futebol (campinho)
    const p = new Part('trave', { noise: 0.02, samples: 3 });
    const Wc = [240, 240, 236];
    p.box(0, -20, 0, 1, -19, 30, Wc); p.box(0, 19, 0, 1, 20, 30, Wc); p.box(0, -20, 30, 1, 20, 32, Wc);
    for (let y = -19; y < 19; y += 3) for (let z = 2; z < 30; z += 3) p.set(-4, y, z, [200, 200, 200]);
    return p;
  } },
  // ----- interiores -----
  balcao_x: { collide: { w: 2, h: 0.6 }, build() {
    const p = new Part('balcao', { noise: 0.03, samples: 3 });
    p.box(-16, -4, 0, 16, 5, 15, (x, y, z) => (z === 14 ? [200, 196, 186] : [150, 104, 64]));
    p.box(6, -2, 15, 12, 3, 19, [50, 52, 56]);
    p.box(7, -1, 18, 11, 2, 20, [100, 200, 140], 'base', true);
    return p;
  } },
  prateleira_x: { collide: { w: 2, h: 0.4 }, build() {
    const p = new Part('prat', { noise: 0.05, samples: 3 });
    const goods = [[200, 50, 40], [240, 200, 60], [60, 120, 200], [240, 240, 230], [80, 160, 80], [230, 120, 40]];
    p.box(-16, -3, 0, 16, 3, 36, (x, y, z) => {
      if (y > -2 && z % 9 !== 0 && z > 1 && Math.abs(x) < 15) return goods[Math.floor(hash3(Math.floor(x / 3), Math.floor(z / 9), 0, 4) * goods.length)];
      return [120, 124, 130];
    });
    return p;
  } },
  prateleira_y: { collide: { w: 0.4, h: 2 }, build() {
    const p = new Part('prat', { noise: 0.05, samples: 3 });
    const goods = [[200, 50, 40], [240, 200, 60], [60, 120, 200], [240, 240, 230], [80, 160, 80], [230, 120, 40]];
    p.box(-3, -16, 0, 3, 16, 36, (x, y, z) => {
      if (x > -2 && z % 9 !== 0 && z > 1 && Math.abs(y) < 15) return goods[Math.floor(hash3(Math.floor(y / 3), Math.floor(z / 9), 1, 4) * goods.length)];
      return [120, 124, 130];
    });
    return p;
  } },
  geladeira: { collide: { w: 0.7, h: 0.6 }, build() {
    const p = new Part('gel', { noise: 0.02, samples: 3 });
    p.box(-5, -5, 0, 5, 5, 30, [236, 236, 236]);
    p.paint(4, -5, 0, 5, 5, 30, (x, y, z) => (z === 19 ? [150, 150, 150] : null));
    p.box(5, 3, 8, 6, 4, 16, [160, 160, 160]);
    return p;
  } },
  cama: { collide: { w: 1.3, h: 2 }, build() {
    const p = new Part('cama', { noise: 0.03, samples: 3 });
    p.box(-10, -16, 0, 10, 16, 6, WOOD);
    p.box(-9, -15, 6, 9, 15, 9, [60, 90, 150]);
    p.box(-8, -15, 9, 8, -9, 11, [236, 236, 230]);
    p.box(-10, -17, 0, 10, -16, 16, WOOD_D);
    return p;
  } },
  sofa: { collide: { w: 2, h: 0.8 }, build() {
    const p = new Part('sofa', { noise: 0.04, samples: 3 });
    const C = [110, 70, 60];
    p.box(-16, -6, 0, 16, 6, 7, C);
    p.box(-16, -6, 7, 16, -3, 16, C);
    p.box(-16, -6, 7, -13, 6, 11, C);
    p.box(13, -6, 7, 16, 6, 11, C);
    return p;
  } },
  mesa: { collide: { w: 1.2, h: 0.8 }, build() {
    const p = new Part('mesa', { noise: 0.03, samples: 3 });
    p.box(-10, -6, 11, 10, 6, 13, WOOD);
    for (const [x, y] of [[-9, -5], [8, -5], [-9, 4], [8, 4]]) p.box(x, y, 0, x + 1, y + 1, 11, WOOD_D);
    return p;
  } },
  tv: { collide: { w: 1, h: 0.4 }, build() {
    const p = new Part('tv', { noise: 0.02, samples: 3 });
    p.box(-8, -3, 0, 8, 3, 10, WOOD_D);
    p.box(-7, -1, 10, 7, 1, 20, [24, 24, 28]);
    p.box(-6, 1, 11, 6, 2, 19, [60, 110, 160], 'base', true);
    return p;
  } },
};

// Semáforo: orientação 'x' (controla trânsito no eixo x) ou 'y'; estado 0=vermelho,1=amarelo,2=verde
export function buildSemaforo(axis, state) {
  const p = new Part('semaforo', { noise: 0.02, samples: 3 });
  p.box(0, 0, 0, 1, 1, 46, METAL);
  const lamps = [[220, 40, 36], [240, 190, 40], [60, 210, 90]];
  if (axis === 'x') {
    p.box(-1, -1, 30, 2, 2, 46, DARK);
    lamps.forEach((c, i) => {
      const on = (2 - i) === 2 - state ? true : false;
      const lit = i === state;
      p.box(2, 0, 42 - i * 5 - 2, 3, 1, 42 - i * 5 + 1, lit ? c : c.map((v) => v * 0.25), 'base', lit);
    });
  } else {
    p.box(-1, -1, 30, 2, 2, 46, DARK);
    lamps.forEach((c, i) => {
      const lit = i === state;
      p.box(0, 2, 42 - i * 5 - 2, 1, 3, 42 - i * 5 + 1, lit ? c : c.map((v) => v * 0.25), 'base', lit);
    });
  }
  return p;
}

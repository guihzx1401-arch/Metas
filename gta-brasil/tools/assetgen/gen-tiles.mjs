// Gera o tileset isométrico do chão (64x32) usado pelo mapa Tiled.
// Cada tile é pintado em coordenadas lógicas (u,v) ∈ [0,1)², garantindo coerência com a projeção.
import fs from 'node:fs';
import { RGBAImage, hash3, mix } from './lib/image.mjs';

const TW = 64, TH = 32, COLS = 8;
const out = new URL('../../public/assets/tilesets/', import.meta.url).pathname;

const n = (u, v, s = 0, q = 16) => hash3(Math.floor(u * q), Math.floor(v * q), s, 3);
const vary = (c, amt, h) => c.map((x) => x * (1 + (h - 0.5) * 2 * amt));

const GRASS = [86, 124, 58], GRASS2 = [96, 132, 62], DARKGRASS = [60, 92, 46];
const ASPH = [72, 74, 78], SIDE = [168, 164, 156], CURB = [200, 198, 192], GUTTER = [92, 92, 94];
const YEL = [222, 184, 52], WHITE = [228, 228, 224];

function grass(base, u, v, s) {
  const h = n(u, v, s, 16), h2 = n(u, v, s + 9, 32);
  let c = vary(base, 0.10, h);
  if (h2 > 0.86) c = mix(c, [128, 160, 80], 0.5);
  if (h2 < 0.08) c = mix(c, [52, 80, 38], 0.6);
  return c;
}
function asphalt(u, v, s = 0) {
  const h = n(u, v, s, 32);
  let c = vary(ASPH, 0.07, h);
  if (n(u, v, s + 4, 32) > 0.94) c = mix(c, [110, 110, 112], 0.5);
  return c;
}
function sidewalk(u, v, s = 0) {
  const ju = (u * 2) % 1, jv = (v * 2) % 1;
  let c = vary(SIDE, 0.05, n(u, v, s, 16));
  if (ju < 0.05 || jv < 0.05) c = mix(c, [120, 118, 112], 0.6);
  return c;
}
function curbEdge(c, d) { // d = distância normalizada até a borda da rua
  if (d < 0.07) return GUTTER;
  if (d < 0.17) return vary(CURB, 0.04, 0.5);
  return c;
}

const TILES = [
  ['grass', (u, v) => grass(GRASS, u, v, 1)],
  ['grass_b', (u, v) => grass(GRASS2, u, v, 2)],
  ['grass_flowers', (u, v) => {
    const h = n(u, v, 5, 16);
    if (h > 0.93) return [230, 200, 60];
    if (h < 0.05) return [210, 80, 90];
    return grass(GRASS, u, v, 3);
  }],
  ['grass_dark', (u, v) => grass(DARKGRASS, u, v, 4)],
  ['dirt', (u, v) => vary([136, 104, 70], 0.12, n(u, v, 6, 16))],
  ['dirt_road', (u, v) => {
    let c = vary([150, 118, 82], 0.1, n(u, v, 7, 16));
    if (Math.abs(v - 0.3) < 0.08 || Math.abs(v - 0.7) < 0.08) c = mix(c, [118, 90, 62], 0.5);
    return c;
  }],
  ['sand', (u, v) => vary([206, 186, 140], 0.06, n(u, v, 8, 32))],
  ['asphalt', (u, v) => asphalt(u, v)],
  ['asphalt_b', (u, v) => {
    let c = asphalt(u, v, 2);
    if (Math.abs(u - v * 0.7 - 0.2) < 0.015) c = [44, 44, 48];
    return c;
  }],
  ['asphalt_dash_x', (u, v) => (Math.abs(v - 0.5) < 0.045 && u > 0.15 && u < 0.7 ? vary(YEL, 0.05, n(u, v, 1, 32)) : asphalt(u, v))],
  ['asphalt_dash_y', (u, v) => (Math.abs(u - 0.5) < 0.045 && v > 0.15 && v < 0.7 ? vary(YEL, 0.05, n(u, v, 1, 32)) : asphalt(u, v))],
  ['asphalt_double_x', (u, v) => (Math.abs(Math.abs(v - 0.5) - 0.07) < 0.03 ? YEL : asphalt(u, v))],
  ['asphalt_double_y', (u, v) => (Math.abs(Math.abs(u - 0.5) - 0.07) < 0.03 ? YEL : asphalt(u, v))],
  ['crosswalk_x', (u, v) => ((v * 3) % 1 < 0.5 && u > 0.08 && u < 0.92 ? vary(WHITE, 0.05, n(u, v, 2, 32)) : asphalt(u, v))],
  ['crosswalk_y', (u, v) => ((u * 3) % 1 < 0.5 && v > 0.08 && v < 0.92 ? vary(WHITE, 0.05, n(u, v, 2, 32)) : asphalt(u, v))],
  ['sidewalk', (u, v) => sidewalk(u, v)],
  ['sidewalk_pt', (u, v) => { // pedra portuguesa em ondas
    const w = Math.sin((u * 2 + Math.sin(v * Math.PI * 2) * 0.25) * Math.PI * 2);
    const base = w > 0.2 ? [36, 36, 40] : [226, 222, 212];
    return vary(base, 0.08, n(u, v, 11, 24));
  }],
  ['curb_n', (u, v) => curbEdge(sidewalk(u, v), v)],
  ['curb_s', (u, v) => curbEdge(sidewalk(u, v), 1 - v)],
  ['curb_w', (u, v) => curbEdge(sidewalk(u, v), u)],
  ['curb_e', (u, v) => curbEdge(sidewalk(u, v), 1 - u)],
  ['curb_nw', (u, v) => curbEdge(sidewalk(u, v), Math.min(u, v))],
  ['curb_ne', (u, v) => curbEdge(sidewalk(u, v), Math.min(1 - u, v))],
  ['curb_sw', (u, v) => curbEdge(sidewalk(u, v), Math.min(u, 1 - v))],
  ['curb_se', (u, v) => curbEdge(sidewalk(u, v), Math.min(1 - u, 1 - v))],
  ['concrete', (u, v) => {
    let c = vary([150, 150, 146], 0.05, n(u, v, 12, 16));
    if (u < 0.03 || v < 0.03) c = mix(c, [110, 110, 106], 0.5);
    if (n(u, v, 13, 8) > 0.92) c = mix(c, [90, 90, 92], 0.3);
    return c;
  }],
  ['parking_x', (u, v) => (v < 0.06 ? WHITE : asphalt(u, v, 5))],
  ['floor_wood', (u, v) => {
    const plank = Math.floor(v * 4);
    const h = hash3(plank, Math.floor(u * 2 + plank * 0.5), 3);
    let c = vary([150, 102, 62], 0.1, h);
    if ((v * 4) % 1 < 0.08) c = [96, 62, 38];
    return vary(c, 0.03, n(u, v, 14, 32));
  }],
  ['floor_tile', (u, v) => {
    const chk = (Math.floor(u * 2) + Math.floor(v * 2)) % 2;
    let c = chk ? [214, 210, 200] : [178, 172, 164];
    if ((u * 2) % 1 < 0.04 || (v * 2) % 1 < 0.04) c = [140, 136, 130];
    return vary(c, 0.03, n(u, v, 15, 16));
  }],
  ['farmland', (u, v) => {
    const row = (u * 4) % 1;
    return vary(row < 0.5 ? [112, 80, 52] : [92, 64, 42], 0.08, n(u, v, 16, 16));
  }],
  ['crops', (u, v) => {
    const row = (u * 4) % 1;
    if (row > 0.25 && row < 0.75) return grass([84, 140, 50], u, v, 17);
    return vary([100, 72, 48], 0.08, n(u, v, 18, 16));
  }],
  ['gravel', (u, v) => vary([138, 132, 124], 0.16, n(u, v, 19, 32))],
  ['water', (u, v) => {
    let c = vary([58, 104, 132], 0.05, n(u, v, 20, 8));
    if (n(u, v, 21, 24) > 0.9) c = mix(c, [150, 190, 210], 0.4);
    return c;
  }],
  ['floor_concrete', (u, v) => vary([128, 126, 122], 0.05, n(u, v, 22, 16))],
  ['asphalt_edge_x', (u, v) => (Math.abs(v - 0.5) < 0.04 ? WHITE : asphalt(u, v))],
  ['asphalt_edge_y', (u, v) => (Math.abs(u - 0.5) < 0.04 ? WHITE : asphalt(u, v))],
  ['asphalt_dashw_x', (u, v) => (Math.abs(v - 0.5) < 0.04 && u < 0.5 ? WHITE : asphalt(u, v))],
  ['asphalt_dashw_y', (u, v) => (Math.abs(u - 0.5) < 0.04 && v < 0.5 ? WHITE : asphalt(u, v))],
  ['stopline_x', (u, v) => (u < 0.14 ? WHITE : asphalt(u, v))],  // linha de retenção (trânsito ao longo de y? ver mapa)
  ['floor_carpet', (u, v) => vary([120, 50, 46], 0.06, n(u, v, 23, 32))],
];

const rows = Math.ceil(TILES.length / COLS);
const img = new RGBAImage(COLS * TW, rows * TH);
TILES.forEach(([name, fn], i) => {
  const ox = (i % COLS) * TW, oy = Math.floor(i / COLS) * TH;
  for (let py = 0; py < TH; py++) for (let px = 0; px < TW; px++) {
    const sx = px - TW / 2 + 0.5, sy = py + 0.5;
    const u = (sx / 32 + sy / 16) / 2, v = (sy / 16 - sx / 32) / 2;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
    const c = fn(u, v);
    // leve sombreamento na borda inferior do losango (relevo sutil)
    img.set(ox + px, oy + py, Math.max(0, Math.min(255, c[0])), Math.max(0, Math.min(255, c[1])), Math.max(0, Math.min(255, c[2])), 255);
  }
});
img.save(out + 'ground.png');
const ids = Object.fromEntries(TILES.map(([name], i) => [name, i]));
fs.writeFileSync(out + 'ground.json', JSON.stringify({ tileWidth: TW, tileHeight: TH, columns: COLS, count: TILES.length, imageWidth: img.width, imageHeight: img.height, ids }, null, 2));
console.log('tiles:', TILES.length);

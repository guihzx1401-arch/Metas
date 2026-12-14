// Ferramenta de autoria do mapa "Vale Sombrio" -> exporta JSON do Tiled (public/assets/maps/vale_sombrio.json).
// O layout é desenhado à mão (coordenadas fixas abaixo), não aleatório: este script só automatiza a
// pintura repetitiva de ruas/calçadas e gera os grafos de trânsito e de pedestres.
// O arquivo exportado pode ser aberto e editado diretamente no Tiled Map Editor.
import fs from 'node:fs';
import { TiledMap } from './tiled.mjs';

const ROOT = new URL('../../public/assets/', import.meta.url).pathname;
const G = JSON.parse(fs.readFileSync(ROOT + 'tilesets/ground.json'));
const BLD = JSON.parse(fs.readFileSync(ROOT + 'buildings/buildings.json'));
const ID = G.ids;

const MW = 200, MH = 172;
const map = new TiledMap(MW, MH, { name: 'ground', image: '../tilesets/ground.png', imagewidth: G.imageWidth, imageheight: G.imageHeight, tilecount: G.count, columns: G.columns });
const ground = map.tileLayer('chao');
const L = {
  zonas: map.objectLayer('zonas'),
  construcoes: map.objectLayer('construcoes'),
  objetos: map.objectLayer('objetos'),
  veiculos: map.objectLayer('veiculos'),
  transito: map.objectLayer('transito'),
  pedestres: map.objectLayer('pedestres'),
  spawns: map.objectLayer('spawns'),
  colisao: map.objectLayer('colisao'),
};

// ---------- RNG determinístico ----------
let seed = 1337;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const pick = (a) => a[Math.floor(rnd() * a.length)];

// ---------- uso do solo ----------
const kind = new Array(MW * MH).fill('grass'); // grass, asphalt, sidewalk, ...
const K = (x, y) => y * MW + x;
const setKind = (x, y, k) => { if (x >= 0 && y >= 0 && x < MW && y < MH) kind[K(x, y)] = k; };
const getKind = (x, y) => (x >= 0 && y >= 0 && x < MW && y < MH ? kind[K(x, y)] : 'void');
const fillRect = (x0, y0, x1, y1, k) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) setKind(x, y, k); };
const tileOverride = new Map();

// ---------- malha viária urbana ----------
const VX = [12, 58, 104, 150];
const HY = [12, 56, 100, 144];
const HWY = 176; // Rodovia VS-040 (norte-sul)

function roadH(cy, x0, x1, sidewalks = true) {
  for (let x = x0; x <= x1; x++) {
    for (let d = -3; d <= 3; d++) setKind(x, cy + d, 'asphalt');
    if (sidewalks) for (const d of [-5, -4, 4, 5]) if (getKind(x, cy + d) !== 'asphalt') setKind(x, cy + d, 'sidewalk');
  }
}
function roadV(cx, y0, y1, sidewalks = true) {
  for (let y = y0; y <= y1; y++) {
    for (let d = -3; d <= 3; d++) setKind(cx + d, y, 'asphalt');
    if (sidewalks) for (const d of [-5, -4, 4, 5]) if (getKind(cx + d, y) !== 'asphalt') setKind(cx + d, y, 'sidewalk');
  }
}

// solo base por região
fillRect(0, 0, MW - 1, MH - 1, 'grass');
fillRect(0, 150, 168, MH - 1, 'forest');                   // mata ao sul
fillRect(0, 0, 5, 149, 'forest'); fillRect(0, 0, 168, 5, 'forest');
fillRect(18, 106, 98, 138, 'dirt');                        // comunidade
fillRect(64, 18, 98, 50, 'concrete');                      // centro comercial
fillRect(110, 18, 144, 50, 'concrete');
fillRect(182, 8, 198, 90, 'crops');                        // fazenda norte
fillRect(182, 104, 198, 140, 'farmland');
fillRect(HWY - 6, 0, HWY + 6, MH - 1, 'gravel');           // acostamento

for (const cy of HY) roadH(cy, VX[0] - 3, VX[3] + 3);
for (const cx of VX) roadV(cx, HY[0] - 3, HY[3] + 3);
roadH(HY[1], VX[3], HWY - 3, false);                       // acesso à rodovia
for (let x = VX[3] + 6; x <= HWY - 4; x++) for (const d of [-5, -4, 4, 5]) setKind(x, HY[1] + d, 'sidewalk');
roadV(HWY, 0, MH - 1, false);
// estradas de terra
for (let x = HWY + 4; x < MW; x++) for (let d = -1; d <= 1; d++) setKind(x, 98 + d, 'dirtroad');
for (let y = HY[3] + 6; y < MH; y++) for (let d = -1; d <= 1; d++) setKind(VX[1] + d, y, 'dirtroad');

// ---------- construções ----------
const buildings = [];
const occupied = new Set();
function place(model, bx, by, extra = {}) {
  const m = BLD[model];
  if (!m) throw new Error('modelo inexistente ' + model);
  for (let y = by; y < by + m.d; y++) for (let x = bx; x < bx + m.w; x++) {
    const k = getKind(x, y);
    if (k === 'asphalt' || k === 'sidewalk') throw new Error(`${model} em (${bx},${by}) invade via em ${x},${y}`);
    if (occupied.has(K(x, y))) throw new Error(`${model} em (${bx},${by}) sobrepõe outra construção em ${x},${y}`);
    if (m.solid) occupied.add(K(x, y));
  }
  const b = { model, x: bx, y: by, w: m.w, d: m.d, ...extra };
  buildings.push(b);
  return b;
}
const block = (i, j) => ({ x0: VX[i] + 6, x1: VX[i + 1] - 6, y0: HY[j] + 6, y1: HY[j + 1] - 6 });
// posicionadores relativos às bordas do quarteirão (1 tile de quintal até a calçada)
const S = (B, model, xo, ex) => place(model, B.x0 + xo, B.y1 - BLD[model].d, ex);
const N = (B, model, xo, ex) => place(model, B.x0 + xo, B.y0 + 1, ex);
const E = (B, model, yo, ex) => place(model, B.x1 - BLD[model].w, B.y0 + yo, ex);
const Wb = (B, model, yo, ex) => place(model, B.x0 + 1, B.y0 + yo, ex);

const props = [];
const prop = (name, x, y, p = {}) => props.push({ name, x, y, p });

// Bloco (0,0) — Jardim das Palmeiras (residencial)
{
  const B = block(0, 0);
  S(B, 'casa_amarela', 1, { id: 'casa_tio_ze', label: 'Casa do Tio Zé', owner: 'tio_ze' });
  S(B, 'casa_rosa', 12);
  S(B, 'sobrado_branco', 23);
  E(B, 'casa_verde', 1);
  E(B, 'casa_azul', 11);
  N(B, 'casa_creme', 1);
  N(B, 'casa_creme', 11, { tint: 1 });
  Wb(B, 'casa_lilas', 10);
  for (const [x, y] of [[B.x0 + 14, B.y0 + 15], [B.x0 + 20, B.y0 + 12], [B.x0 + 17, B.y0 + 20], [B.x0 + 11, B.y0 + 22]]) prop(pick(['tree_mango', 'tree_mango', 'tree_ipe']), x, y);
  for (let x = B.x0 + 12; x < B.x0 + 22; x++) prop('hedge_x', x + 0.5, B.y1 - 9.5);
}
// Bloco (1,0) — Centro comercial
{
  const B = block(1, 0);
  S(B, 'mercado', 1, { shop: 'mercado', label: 'Mercado Vale' });
  S(B, 'lanchonete', 17, { shop: 'lanchonete', label: 'Lanchonete do Bigode' });
  S(B, 'loja_roupas', 26, { shop: 'roupas', label: 'Modas Vale' });
  E(B, 'padaria', 1, { shop: 'padaria', label: 'Padaria Pão Quente' });
  E(B, 'farmacia', 11, { shop: 'farmacia', label: 'Farmácia Popular' });
  N(B, 'predio', 1, { label: 'Edifício Ipê' });
  // estacionamento do mercado
  for (let y = B.y0 + 13; y <= B.y0 + 19; y++) for (let x = B.x0 + 1; x <= B.x0 + 22; x++) setKind(x, y, 'parking');
  for (const x of [B.x0 + 19.5, B.x0 + 21.5]) prop('mesa_bar', x, B.y1 + 0.2 - 8.6);
}
// Bloco (2,0) — Delegacia, igreja e praça da matriz
{
  const B = block(2, 0);
  S(B, 'delegacia', 1, { label: 'Delegacia de Vale Sombrio', service: 'delegacia' });
  S(B, 'igreja', 20, { label: 'Igreja Matriz' });
  fillRect(B.x0, B.y0, B.x1, B.y0 + 16, 'portuguese');
  for (let x = B.x0 + 3; x < B.x1 - 2; x += 6) prop(pick(['tree_ipe', 'tree_mango', 'palm']), x + 0.5, B.y0 + 4.5);
  for (let x = B.x0 + 5; x < B.x1 - 4; x += 8) prop('bench_x', x + 0.5, B.y0 + 9.5);
  prop('orelhao', B.x0 + 2.5, B.y0 + 13.5);
  prop('vaso', B.x0 + 15.5, B.y0 + 13.5); prop('vaso', B.x0 + 20.5, B.y0 + 13.5);
}
// Bloco (0,1) — residencial
{
  const B = block(0, 1);
  S(B, 'casa_amarela', 1);
  S(B, 'casa_rosa', 11);
  S(B, 'sobrado_branco', 22);
  E(B, 'casa_verde', 2);
  E(B, 'sobrado_laranja', 12);
  N(B, 'casa_creme', 1);
  Wb(B, 'casa_lilas', 10);
  for (const [x, y] of [[B.x0 + 13, B.y0 + 6], [B.x0 + 18, B.y0 + 14], [B.x0 + 12, B.y0 + 17]]) prop('tree_mango', x, y);
}
// Bloco (1,1) — Praça Central + concessionária
{
  const B = block(1, 1);
  fillRect(B.x0, B.y0, B.x0 + 20, B.y1, 'portuguese');
  fillRect(B.x0 + 4, B.y0 + 4, B.x0 + 16, B.y1 - 4, 'grass');
  for (let y = B.y0 + 5; y < B.y1 - 4; y += 5) { prop(pick(['tree_mango', 'tree_ipe']), B.x0 + 6.5, y + 0.5); prop(pick(['palm', 'tree_ipe']), B.x0 + 14.5, y + 0.5); }
  for (let y = B.y0 + 6; y < B.y1 - 5; y += 7) { prop('bench_y', B.x0 + 2.5, y + 0.5); prop('bench_y', B.x0 + 18.5, y + 0.5); }
  prop('orelhao', B.x0 + 1.5, B.y0 + 1.5);
  prop('mesa_bar', B.x0 + 10.5, B.y0 + 2.2); prop('mesa_bar', B.x0 + 13.5, B.y0 + 2.2);
  S(B, 'concessionaria', 22, { shop: 'concessionaria', label: 'Autos Vale', service: 'concessionaria' });
  for (let y = B.y0 + 3; y <= B.y0 + 15; y++) for (let x = B.x0 + 22; x <= B.x1; x++) setKind(x, y, 'parking');
}
// Bloco (2,1) — Posto, oficina e hospital
{
  const B = block(2, 1);
  fillRect(B.x0, B.y0, B.x0 + 21, B.y0 + 17, 'concrete');
  place('posto_cobertura', B.x0 + 3, B.y0 + 4, { label: 'Posto Vale', service: 'posto' });
  for (const [x, y] of [[B.x0 + 6, B.y0 + 7.5], [B.x0 + 10, B.y0 + 7.5], [B.x0 + 6, B.y0 + 10.5], [B.x0 + 10, B.y0 + 10.5]]) prop('bomba', x, y, { interact: 'abastecer' });
  place('posto_loja', B.x0 + 15, B.y0 + 2, { shop: 'conveniencia', label: 'Conveniência' });
  S(B, 'oficina', 1, { service: 'oficina', label: 'Oficina do Neném' });
  S(B, 'hospital', 17, { service: 'hospital', label: 'Hospital Municipal' });
  prop('cacamba', B.x0 + 24.5, B.y0 + 3.5);
}
// Blocos (0,2) e (1,2) — Comunidade do Morro Azul
const barracos = ['barraco_a', 'barraco_b', 'barraco_c', 'barraco_d', 'barraco_e'];
for (const i of [0, 1]) {
  const B = block(i, 2);
  for (let ry = B.y0 + 1; ry + 6 <= B.y1; ry += 8) {
    let x = B.x0 + 1;
    while (true) {
      const m = pick(barracos);
      if (x + BLD[m].w > B.x1) break;
      place(m, x, ry);
      x += BLD[m].w + (rnd() < 0.5 ? 1 : 2);
    }
    for (let x2 = B.x0; x2 <= B.x1; x2++) if (rnd() < 0.08) prop(pick(['lixeira', 'bush', 'cacamba']), x2 + 0.5, ry + 6.9);
  }
}
// Bloco (2,2) — residencial com campinho de futebol
{
  const B = block(2, 2);
  fillRect(B.x0 + 2, B.y0 + 2, B.x0 + 20, B.y0 + 14, 'dirt');
  prop('trave_y', B.x0 + 3, B.y0 + 8.5); prop('trave_y', B.x0 + 20, B.y0 + 8.5);
  S(B, 'casa_azul', 1);
  S(B, 'casa_rosa', 11);
  S(B, 'casa_amarela', 22);
  E(B, 'casa_verde', 1);
}
// Fazenda (leste da rodovia)
place('casa_fazenda', 184, 92, { label: 'Fazenda Boa Esperança' });
place('celeiro', 186, 106);
for (let y = 104; y <= 140; y++) { prop('cerca_y', 181.5, y + 0.5); }
for (let x = 182; x < 199; x++) prop('cerca_x', x + 0.5, 103.5);

// ---------- mobiliário urbano ao longo das calçadas ----------
function nearRoadOrBuilding(x, y) {
  for (const b of buildings) if (x > b.x - 1.5 && x < b.x + b.w + 1.5 && y > b.y - 1.5 && y < b.y + b.d + 1.5) return true;
  return false;
}
for (const cy of HY) for (let x = VX[0] + 8; x < VX[3] - 6; x += 9) {
  if (VX.some((cx) => Math.abs(x - cx) < 8)) continue;
  prop('poste', x + 0.5, cy - 4.6); prop('poste', x + 3.5, cy + 5.4);
  if (rnd() < 0.5) prop(pick(['lixeira', 'hidrante']), x + 5.5, cy - 4.6);
}
for (const cx of VX) for (let y = HY[0] + 8; y < HY[3] - 6; y += 9) {
  if (HY.some((cy) => Math.abs(y - cy) < 8)) continue;
  prop('poste', cx - 4.6, y + 0.5); prop('poste', cx + 5.4, y + 4.5);
}
for (let y = 4; y < MH; y += 12) prop('poste', HWY - 4.5, y + 0.5);
prop('ponto_onibus', VX[1] + 14.5, HY[1] - 4.6);
prop('ponto_onibus', VX[2] + 14.5, HY[2] - 4.6);
prop('placa_pare', HWY - 5, HY[1] - 4);
// árvores na mata e bordas
for (let i = 0; i < 520; i++) {
  const x = Math.floor(rnd() * MW), y = Math.floor(rnd() * MH);
  if (getKind(x, y) === 'forest' && !nearRoadOrBuilding(x, y)) prop(rnd() < 0.8 ? 'tree_mango' : 'bush', x + 0.5, y + 0.5);
}
for (let i = 0; i < 90; i++) {
  const x = VX[3] + 7 + Math.floor(rnd() * 16), y = 8 + Math.floor(rnd() * 140);
  if (getKind(x, y) === 'grass' && Math.abs(y - HY[1]) > 7) prop(pick(['tree_mango', 'palm', 'bush', 'tree_ipe']), x + 0.5, y + 0.5);
}

// ---------- semáforos ----------
const SIGNALS = [[VX[1], HY[1]], [VX[2], HY[1]], [VX[1], HY[2]], [VX[2], HY[2]]];
for (const [cx, cy] of SIGNALS) {
  const id = `${cx}_${cy}`;
  prop('semaforo_x', cx - 4.5, cy + 4.5, { signal: id, axis: 'x' });
  prop('semaforo_x', cx + 4.5, cy - 4.5, { signal: id, axis: 'x' });
  prop('semaforo_y', cx - 4.5, cy - 4.5, { signal: id, axis: 'y' });
  prop('semaforo_y', cx + 4.5, cy + 4.5, { signal: id, axis: 'y' });
}

// ---------- pintura dos tiles ----------
const isSignal = (cx, cy) => SIGNALS.some(([a, b]) => a === cx && b === cy);
const inIntersection = (x, y) => VX.some((cx) => Math.abs(x - cx) <= 3) && HY.some((cy) => Math.abs(y - cy) <= 3);
for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
  const k = getKind(x, y);
  let t;
  const h = rnd();
  switch (k) {
    case 'grass': t = h < 0.05 ? ID.grass_flowers : h < 0.5 ? ID.grass : ID.grass_b; break;
    case 'forest': t = h < 0.7 ? ID.grass_dark : ID.grass_b; break;
    case 'dirt': t = h < 0.15 ? ID.grass_b : ID.dirt; break;
    case 'dirtroad': t = ID.dirt_road; break;
    case 'concrete': t = ID.concrete; break;
    case 'parking': t = (x % 3 === 0) ? ID.parking_x : ID.asphalt; break;
    case 'portuguese': t = ID.sidewalk_pt; break;
    case 'crops': t = ID.crops; break;
    case 'farmland': t = ID.farmland; break;
    case 'gravel': t = ID.gravel; break;
    case 'sidewalk': {
      const a = (dx, dy) => getKind(x + dx, y + dy) === 'asphalt';
      const n = a(0, -1), s = a(0, 1), w = a(-1, 0), e = a(1, 0);
      if (n && w) t = ID.curb_nw; else if (n && e) t = ID.curb_ne; else if (s && w) t = ID.curb_sw; else if (s && e) t = ID.curb_se;
      else if (n) t = ID.curb_n; else if (s) t = ID.curb_s; else if (w) t = ID.curb_w; else if (e) t = ID.curb_e;
      else t = ID.sidewalk;
      break;
    }
    case 'asphalt': {
      t = h < 0.06 ? ID.asphalt_b : ID.asphalt;
      if (Math.abs(x - HWY) <= 3) {
        if (x === HWY && !(Math.abs(y - HY[1]) <= 3)) t = ID.asphalt_double_y;
        break;
      }
      if (inIntersection(x, y)) break;
      // faixa de pedestres nos braços dos cruzamentos semaforizados
      for (const [cx, cy] of SIGNALS) {
        if (Math.abs(y - cy) <= 3 && (Math.abs(x - cx) === 4 || Math.abs(x - cx) === 5)) t = ID.crosswalk_x;
        if (Math.abs(x - cx) <= 3 && (Math.abs(y - cy) === 4 || Math.abs(y - cy) === 5)) t = ID.crosswalk_y;
      }
      if (t === ID.crosswalk_x || t === ID.crosswalk_y) break;
      if (HY.includes(y) || y === HY[1]) t = ID.asphalt_dash_x;
      if (VX.includes(x)) t = ID.asphalt_dash_y;
      break;
    }
    default: t = ID.grass;
  }
  ground.set(x, y, t);
}

// ---------- exportação de objetos ----------
for (const b of buildings) {
  const m = BLD[b.model];
  L.construcoes.rect(b.model, 'building', b.x, b.y, b.w, b.d, {
    model: b.model, ...(b.id ? { id: b.id } : {}), ...(b.label ? { label: b.label } : {}), ...(b.shop ? { shop: b.shop } : {}),
    ...(b.service ? { service: b.service } : {}), ...(b.owner ? { owner: b.owner } : {}), interior: m.interior || '',
  });
}
for (const p of props) L.objetos.point(p.name, 'prop', p.x, p.y, p.p);

// zonas (bairros)
const zone = (name, x0, y0, x1, y1) => L.zonas.rect(name, 'zone', x0, y0, x1 - x0, y1 - y0);
zone('Jardim das Palmeiras', 0, 0, VX[1], HY[1]);
zone('Centro', VX[1], 0, VX[3], HY[1]);
zone('Vila Nova', 0, HY[1], VX[1], HY[2]);
zone('Praça Central', VX[1], HY[1], VX[2], HY[2]);
zone('Setor de Serviços', VX[2], HY[1], VX[3], HY[2]);
zone('Comunidade do Morro Azul', 0, HY[2], VX[2], HY[3] + 6);
zone('Bairro São José', VX[2], HY[2], VX[3], HY[3] + 6);
zone('Rodovia VS-040', VX[3] + 6, 0, HWY + 6, MH);
zone('Fazenda Boa Esperança', HWY + 6, 0, MW, MH);
zone('Mata do Sabiá', 0, HY[3] + 6, HWY - 6, MH);

// ---------- grafo de trânsito (nós nos cruzamentos) ----------
const tnodes = new Map();
const tnode = (name, x, y, p = {}) => { tnodes.set(name, { name, x, y, p, links: new Set() }); };
const tlink = (a, b) => { tnodes.get(a).links.add(b); tnodes.get(b).links.add(a); };
for (const cx of VX) for (const cy of HY) tnode(`n_${cx}_${cy}`, cx + 0.5, cy + 0.5, isSignal(cx, cy) ? { signal: `${cx}_${cy}` } : {});
for (let i = 0; i < VX.length; i++) for (let j = 0; j < HY.length; j++) {
  if (i + 1 < VX.length) tlink(`n_${VX[i]}_${HY[j]}`, `n_${VX[i + 1]}_${HY[j]}`);
  if (j + 1 < HY.length) tlink(`n_${VX[i]}_${HY[j]}`, `n_${VX[i]}_${HY[j + 1]}`);
}
tnode('hwy_norte', HWY + 0.5, 0.5, { edge: true });
tnode('hwy_trevo', HWY + 0.5, HY[1] + 0.5);
tnode('hwy_sul', HWY + 0.5, MH - 0.5, { edge: true });
tlink('hwy_norte', 'hwy_trevo'); tlink('hwy_trevo', 'hwy_sul'); tlink('hwy_trevo', `n_${VX[3]}_${HY[1]}`);
for (const n of tnodes.values()) L.transito.point(n.name, 'traffic_node', n.x, n.y, { ...n.p, links: [...n.links].join(',') });

// ---------- grafo de pedestres (cantos de calçada + portas) ----------
const pnodes = new Map();
const pnode = (name, x, y, p = {}) => { if (!pnodes.has(name)) pnodes.set(name, { name, x, y, p, links: new Set() }); return name; };
const plink = (a, b) => { pnodes.get(a).links.add(b); pnodes.get(b).links.add(a); };
const corner = (cx, cy, sx, sy) => pnode(`c_${cx}_${cy}_${sx}${sy}`, cx + 0.5 + sx * 4.5, cy + 0.5 + sy * 4.5);
// segmentos de calçada (para inserir portas no meio)
const segments = [];
for (let i = 0; i < VX.length; i++) for (let j = 0; j < HY.length; j++) {
  const cx = VX[i], cy = HY[j];
  const cs = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) cs[`${sx}${sy}`] = corner(cx, cy, sx, sy);
  // travessias (faixas)
  plink(cs['-1-1'], cs['1-1']); plink(cs['-11'], cs['11']); plink(cs['-1-1'], cs['-11']); plink(cs['1-1'], cs['11']);
  if (i + 1 < VX.length) for (const sy of [-1, 1]) segments.push([cs[`1${sy}`], corner(VX[i + 1], cy, -1, sy), 'x', cy + 0.5 + sy * 4.5]);
  if (j + 1 < HY.length) for (const sx of [-1, 1]) segments.push([cs[`${sx}1`], corner(cx, HY[j + 1], sx, -1), 'y', cx + 0.5 + sx * 4.5]);
}
// portas de estabelecimentos/casas viradas para a rua
const DOOR_OFF = { '+y': [0, 1], '-y': [0, -1], '+x': [1, 0], '-x': [-1, 0] };
let doorCount = 0;
for (const b of buildings) {
  const m = BLD[b.model];
  for (const d of m.doors || []) {
    const [ox, oy] = DOOR_OFF[d.side];
    let dx, dy;
    if (d.side === '+y') { dx = b.x + d.at; dy = b.y + b.d; } else if (d.side === '-y') { dx = b.x + d.at; dy = b.y; }
    else if (d.side === '+x') { dx = b.x + b.w; dy = b.y + d.at; } else { dx = b.x; dy = b.y + d.at; }
    // procura a calçada à frente da porta
    for (let s = 1; s < 5; s++) {
      const tx = dx + ox * s, ty = dy + oy * s;
      if (getKind(Math.floor(tx), Math.floor(ty)) !== 'sidewalk') continue;
      const seg = segments.find(([a, bb, axis, line]) => {
        const A = pnodes.get(a), Bn = pnodes.get(bb);
        if (axis === 'x') return Math.abs(line - (Math.floor(ty) + 0.5)) < 1.01 && tx > Math.min(A.x, Bn.x) && tx < Math.max(A.x, Bn.x);
        return Math.abs(line - (Math.floor(tx) + 0.5)) < 1.01 && ty > Math.min(A.y, Bn.y) && ty < Math.max(A.y, Bn.y);
      });
      if (!seg) break;
      const nx = seg[2] === 'x' ? tx : seg[3], ny = seg[2] === 'x' ? seg[3] : ty;
      const name = pnode(`porta_${doorCount++}`, nx, ny, { door_x: dx + ox * 0.4, door_y: dy + oy * 0.4, shop: b.shop || '' });
      (seg.doors ||= []).push(name);
      break;
    }
  }
}
for (const seg of segments) {
  const [a, b, axis] = seg;
  const chain = [a, ...(seg.doors || []).sort((p, q) => (axis === 'x' ? pnodes.get(p).x - pnodes.get(q).x : pnodes.get(p).y - pnodes.get(q).y) * (axis === 'x' ? Math.sign(pnodes.get(b).x - pnodes.get(a).x) : Math.sign(pnodes.get(b).y - pnodes.get(a).y))), b];
  for (let i = 0; i + 1 < chain.length; i++) plink(chain[i], chain[i + 1]);
}
// praças
const pB = block(1, 1);
const pr = [pnode('praca_1', pB.x0 + 2.5, pB.y0 + 2.5), pnode('praca_2', pB.x0 + 18.5, pB.y0 + 2.5), pnode('praca_3', pB.x0 + 18.5, pB.y1 - 1.5), pnode('praca_4', pB.x0 + 2.5, pB.y1 - 1.5)];
for (let i = 0; i < 4; i++) plink(pr[i], pr[(i + 1) % 4]);
plink(pr[0], corner(VX[1], HY[1], 1, 1)); plink(pr[3], corner(VX[1], HY[2], 1, -1));
for (const n of pnodes.values()) L.pedestres.point(n.name, 'ped_node', n.x, n.y, { ...n.p, links: [...n.links].join(',') });

// ---------- veículos estacionados ----------
const tio = buildings.find((b) => b.id === 'casa_tio_ze');
const veh = (model, x, y, heading, p = {}) => L.veiculos.point(model, 'vehicle', x, y, { model, heading, ...p });
veh('popular', tio.x + tio.w + 1.6, tio.y + 3.5, 90, { color: '#b8262a', locked: false, owner: 'tio_ze', id: 'carro_tio_ze' });
const cB = block(1, 0);
veh('sedan', cB.x0 + 4.5, cB.y0 + 16, 90, { color: '#3d5a8c', locked: true });
veh('suv', cB.x0 + 10.5, cB.y0 + 16, 90, { color: '#222226', locked: true });
veh('pickup', cB.x0 + 16.5, cB.y0 + 16, 270, { color: '#d8d8d2', locked: false });
const kB = block(1, 1);
veh('sedan', kB.x0 + 25, kB.y0 + 6, 0, { color: '#f0f0ee', locked: true, forsale: 38000 });
veh('suv', kB.x0 + 25, kB.y0 + 11, 0, { color: '#6b1e22', locked: true, forsale: 72000 });
veh('popular', kB.x0 + 31, kB.y0 + 6, 0, { color: '#2a6a3a', locked: true, forsale: 21000 });
veh('pickup', kB.x0 + 31, kB.y0 + 12, 0, { color: '#c9a227', locked: true, forsale: 64000 });
const sB = block(2, 1);
veh('taxi', sB.x0 + 18, sB.y0 + 12, 180, { color: '#f2f2ee', locked: false });
veh('police', block(2, 0).x0 + 6, block(2, 0).y1 - 11.2, 0, { color: '#f4f4f4', locked: true });
veh('truck', 192, 98, 180, { color: '#d9a326', locked: false });
veh('pickup', 190, 100.8, 0, { color: '#7a4a2a', locked: false });

// ---------- spawns e pontos de missão ----------
L.spawns.point('jogador', 'player_spawn', tio.x + 3.5, tio.y + tio.d + 1.2);
L.spawns.point('tio_ze', 'npc', tio.x + 2.2, tio.y + tio.d + 0.8, { role: 'missao', nome: 'Tio Zé', shirt: '#c98a2a', hair: 'cap' });
L.spawns.point('hospital', 'respawn', sB.x0 + 25, sB.y1 + 2.5);
L.spawns.point('delegacia', 'respawn', block(2, 0).x0 + 7, block(2, 0).y1 + 2.5);
for (const [x, y] of [[pB.x0 + 9, pB.y0 + 3], [pB.x0 + 10, pB.y0 + 12], [block(2, 0).x0 + 12, block(2, 0).y0 + 12], [VX[1] + 12, HY[1] - 4.5]]) {
  L.spawns.point('conversa', 'chat', x, y);
}

map.save(ROOT + 'maps/vale_sombrio.json', { nome: 'Vale Sombrio', versao: '0.1' });
console.log(`mapa ${MW}x${MH}: ${buildings.length} construções, ${props.length} objetos, ${tnodes.size} nós de trânsito, ${pnodes.size} nós de pedestres, ${doorCount} portas na calçada`);

// ---------- interiores ----------
function interiorMap(file, w, d, floorTile, shell, furniture, exitAt) {
  const m = new TiledMap(w, d + 2, { name: 'ground', image: '../tilesets/ground.png', imagewidth: G.imageWidth, imageheight: G.imageHeight, tilecount: G.count, columns: G.columns });
  const gl = m.tileLayer('chao');
  for (let y = 0; y < d; y++) for (let x = 0; x < w; x++) gl.set(x, y, typeof floorTile === 'function' ? floorTile(x, y) : floorTile);
  for (let x = exitAt - 1; x <= exitAt + 1; x++) gl.set(x, d, ID.sidewalk);
  const obj = m.objectLayer('objetos');
  const sp = m.objectLayer('spawns');
  for (const f of furniture) obj.point(f[0], 'prop', f[1], f[2], f[3] || {});
  sp.point('entrada', 'player_spawn', exitAt + 0.5, d - 1.2);
  sp.point('saida', 'exit', exitAt + 0.5, d + 0.4);
  m.save(ROOT + `maps/${file}.json`, { shell, largura: w, profundidade: d });
}
interiorMap('interior_casa', 10, 8, (x, y) => (x >= 4 && x <= 7 && y >= 3 && y <= 5 ? ID.floor_carpet : ID.floor_wood), 'int_casa', [
  ['cama', 1.9, 2.3, { interact: 'dormir' }], ['sofa', 6, 1.0], ['tv', 6, 6.6], ['mesa', 3.2, 6.2], ['geladeira', 9.0, 1.0, { interact: 'geladeira' }],
], 6);
interiorMap('interior_loja', 12, 10, ID.floor_tile, 'int_loja', [
  ['balcao_x', 4, 3.4, { interact: 'comprar' }], ['prateleira_x', 4, 0.6], ['prateleira_x', 9, 0.6], ['prateleira_y', 0.6, 6], ['prateleira_x', 8, 5.6], ['geladeira', 11.2, 4],
], 7);
interiorMap('interior_oficina', 12, 10, ID.floor_concrete, 'int_oficina', [
  ['balcao_x', 4, 3.4, { interact: 'oficina' }], ['prateleira_x', 4, 0.6], ['cacamba', 10, 2],
], 7);
interiorMap('interior_servico', 12, 10, ID.floor_tile, 'int_servico', [
  ['balcao_x', 6, 3.4, { interact: 'atendimento' }], ['bench_y', 1.2, 6], ['bench_y', 1.2, 8], ['vaso', 11, 1], ['vaso', 1, 1],
], 7);
console.log('interiores gerados');

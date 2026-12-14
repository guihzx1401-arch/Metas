// Personagem humano em voxels, com partes articuladas e camadas tingíveis.
// Camadas: base (sapatos, cinto, olhos, arma, contorno, sombra), skin, shirt, pants, hair (passe separado).
import { Part, render, matIdentity, matMul, matRotAbout, matRotZ, matTranslate, Sheet } from '../lib/voxel.mjs';

const W = [236, 236, 236]; // albedo branco p/ camadas tingíveis
const SKIN = [238, 238, 238];
const SHOE = [44, 38, 36];
const SOLE = [210, 205, 195];
const BELT = [52, 40, 30];
const EYE = [24, 20, 22];
const MOUTH = [150, 110, 100];
const GUN = [40, 42, 46];

export const FRAMES = { idle: 0, walk: 1, walkCount: 8, run: 9, runCount: 6, punch: 15, punchCount: 4, gun: 19, down: 20 };
export const FRAMES_PER_DIR = 21;
export const CELL = { w: 96, h: 84, ox: 36, oy: 72 };

function buildBody() {
  const p = {};
  const leg = (y0) => {
    const part = new Part('leg', { noise: 0.04 });
    part.box(-1, y0, 2, 2, y0 + 3, 13, W, 'pants');
    part.box(-1, y0, 0, 3, y0 + 3, 2, (x, y, z) => (z === 0 ? SOLE : SHOE), 'base');
    return part;
  };
  p.legL = leg(-3);
  p.legR = leg(0);
  const torso = new Part('torso', { noise: 0.03 });
  torso.box(-2, -4, 14, 2, 4, 23, W, 'shirt');
  torso.box(-2, -4, 13, 2, 4, 14, BELT, 'base');
  torso.carve(-2, -4, 22, 2, -3, 23);
  torso.carve(-2, 3, 22, 2, 4, 23);
  // gola
  torso.paint(1, -1, 22, 2, 1, 23, SKIN, 'skin');
  p.torso = torso;
  const arm = (y0) => {
    const part = new Part('arm', { noise: 0.03 });
    part.box(-1, y0, 17, 1, y0 + 2, 22, W, 'shirt');
    part.box(-1, y0, 12, 1, y0 + 2, 17, SKIN, 'skin');
    return part;
  };
  p.armL = arm(-6);
  p.armR = arm(4);
  const head = new Part('head', { noise: 0.02 });
  head.box(-1, -1, 23, 1, 1, 24, SKIN, 'skin');
  head.box(-2, -2, 24, 3, 2, 29, SKIN, 'skin');
  head.set(2, -2, 26, EYE, 'base');
  head.set(2, 1, 26, EYE, 'base');
  head.set(2, -1, 25, MOUTH, 'skin');
  head.set(2, 0, 25, MOUTH, 'skin');
  head.set(3, -1, 26, SKIN, 'skin'); // nariz
  p.head = head;
  const gun = new Part('gun', { noise: 0 });
  gun.box(-1, 4, 6, 1, 6, 12, GUN, 'base');
  gun.box(-3, 4, 10, -1, 6, 12, GUN, 'base');
  p.gun = gun;
  return p;
}

export const HAIR_STYLES = ['short', 'long', 'cap', 'curly'];

function buildHair(style) {
  const h = new Part('hair', { noise: 0.07 });
  if (style === 'short') {
    h.box(-3, -3, 29, 3, 3, 30, W, 'hair');
    h.box(-3, -3, 26, -2, 3, 29, W, 'hair');
    h.box(-2, -3, 27, 1, -2, 29, W, 'hair');
    h.box(-2, 2, 27, 1, 3, 29, W, 'hair');
  } else if (style === 'long') {
    h.box(-3, -3, 29, 3, 3, 30, W, 'hair');
    h.box(-4, -3, 19, -2, 3, 29, W, 'hair');
    h.box(-2, -3, 22, 2, -2, 29, W, 'hair');
    h.box(-2, 2, 22, 2, 3, 29, W, 'hair');
    h.box(2, -2, 28, 3, 2, 29, W, 'hair'); // franja
  } else if (style === 'cap') {
    h.box(-3, -3, 28, 3, 3, 31, W, 'hair');
    h.carve(-3, -3, 30, -2, 3, 31);
    h.box(3, -2, 28, 6, 2, 29, W, 'hair');
    h.box(-3, -2, 26, -2, 2, 28, [70, 50, 40], 'hair');
  } else if (style === 'curly') {
    const cx = 0, cy = 0, cz = 28;
    h.shape(-5, -5, 24, 4, 5, 33, (x, y, z) => {
      const dx = (x - cx + 0.6) / 4.6, dy = (y - cy) / 4.4, dz = (z - cz) / 4.4;
      return dx * dx + dy * dy + dz * dz < 1 && !(x > 1.5 && z < 28.5);
    }, W, 'hair');
  }
  return h;
}

// Pose -> matrizes de cada parte
function poseMats(kind, t, body) {
  let legL = 0, legR = 0, armL = 0, armR = 0, armLroll = 0, armRroll = 0, lean = 0, bob = 0, twist = 0;
  let gun = false;
  const p = t * Math.PI * 2;
  if (kind === 'walk') {
    legL = 0.55 * Math.sin(p); legR = -legL;
    armL = -0.45 * Math.sin(p); armR = -armL;
    bob = -0.7 * Math.abs(Math.sin(p));
  } else if (kind === 'run') {
    legL = 0.95 * Math.sin(p); legR = -legL;
    armL = -0.85 * Math.sin(p); armR = -armL;
    lean = 0.2; bob = -1.3 * Math.abs(Math.sin(p)) + 0.4;
  } else if (kind === 'punch') {
    const k = Math.round(t * 4);
    const seq = [
      { armR: 0.5, twist: -0.25, armL: -0.5 },
      { armR: -1.55, twist: 0.3, armL: 0.2, legL: -0.3, legR: 0.25 },
      { armR: -1.45, twist: 0.25, armL: 0.1, legL: -0.3, legR: 0.25 },
      { armR: -0.6, twist: 0.05, armL: -0.3 },
    ][k % 4];
    armR = seq.armR; twist = seq.twist; armL = seq.armL; legL = seq.legL || 0; legR = seq.legR || 0;
    armLroll = 0.1; armRroll = -0.15;
  } else if (kind === 'gun') {
    armR = -Math.PI / 2; armL = -1.25; armLroll = -0.45; twist = 0.12; gun = true;
  }
  const hip = (y) => [0.5, y, 13];
  const torsoPivot = [0, 0, 13];
  let torsoM = matRotAbout(torsoPivot, 0, lean, twist);
  const mats = {
    legL: matRotAbout(hip(-1.5), 0, legL, 0),
    legR: matRotAbout(hip(1.5), 0, legR, 0),
    torso: torsoM,
    head: torsoM,
    armL: matMul(torsoM, matRotAbout([0, -5, 21.5], armLroll, armL, 0)),
    armR: matMul(torsoM, matRotAbout([0, 5, 21.5], armRroll, armR, 0)),
  };
  if (gun) mats.gun = mats.armR;
  const bobM = matTranslate(0, 0, bob);
  for (const k of Object.keys(mats)) mats[k] = matMul(bobM, mats[k]);
  return mats;
}

function downMats() {
  // deitado de costas, braços abertos, centralizado
  const base = matMul(matTranslate(14, 0, 2.2), matRotAbout([0, 0, 0], 0, -Math.PI / 2, 0));
  return {
    legL: matMul(base, matRotAbout([0.5, -1.5, 13], -0.15, 0, 0)),
    legR: matMul(base, matRotAbout([0.5, 1.5, 13], 0.15, 0, 0)),
    torso: base,
    head: base,
    armL: matMul(base, matRotAbout([0, -5, 21.5], -1.1, 0, 0)),
    armR: matMul(base, matRotAbout([0, 5, 21.5], 1.1, 0, 0)),
  };
}

function frameList() {
  const f = [{ kind: 'idle', t: 0 }];
  for (let i = 0; i < 8; i++) f.push({ kind: 'walk', t: i / 8 });
  for (let i = 0; i < 6; i++) f.push({ kind: 'run', t: i / 6 });
  for (let i = 0; i < 4; i++) f.push({ kind: 'punch', t: i / 4 });
  f.push({ kind: 'gun', t: 0 });
  f.push({ kind: 'down', t: 0 });
  return f;
}

export function renderCharacterSheets() {
  const body = buildBody();
  const hairs = Object.fromEntries(HAIR_STYLES.map((s) => [s, buildHair(s)]));
  const frames = frameList();
  const cols = FRAMES_PER_DIR, rows = 8;
  const layers = ['base', 'skin', 'shirt', 'pants'];
  const sheets = {};
  for (const l of layers) sheets[l] = new Sheet(cols, rows, CELL.w, CELL.h);
  for (const s of HAIR_STYLES) sheets['hair_' + s] = new Sheet(cols, rows, CELL.w, CELL.h);

  for (let dir = 0; dir < 8; dir++) {
    const world = matRotZ(dir * Math.PI / 4);
    frames.forEach((fr, fi) => {
      const mats = fr.kind === 'down' ? downMats() : poseMats(fr.kind, fr.t, body);
      const items = [];
      for (const k of ['legL', 'legR', 'torso', 'head', 'armL', 'armR', 'gun']) {
        if (!mats[k]) continue;
        items.push({ part: body[k], mat: mats[k] });
      }
      const res = render({
        width: CELL.w, height: CELL.h, ox: CELL.ox, oy: CELL.oy, items, world, layers,
        outline: true, outlineLayer: 'base', shadow: 'inline', shadowAlpha: 70, edgeThreshold: 2.2,
      });
      const idx = dir * cols + fi;
      for (const l of layers) sheets[l].put(idx, res.layers[l]);
      const block = new Uint8Array(res.owner.length);
      for (let i = 0; i < block.length; i++) block[i] = res.owner[i] !== -1 ? 1 : 0;
      for (const s of HAIR_STYLES) {
        const hr = render({
          width: CELL.w, height: CELL.h, ox: CELL.ox, oy: CELL.oy,
          items: [{ part: hairs[s], mat: mats.head }], world, layers: ['hair'],
          outline: true, outlineLayer: 'hair', outlineBlock: block, zTest: res.depth, shadow: false, edgeThreshold: 2.2,
        });
        sheets['hair_' + s].put(idx, hr.layers.hair);
      }
    });
  }
  return sheets;
}

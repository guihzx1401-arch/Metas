// Renderiza cada construção (imagem + sombra separada) e gera buildings.json com âncoras e portas.
import fs from 'node:fs';
import { render, bounds, crop } from './lib/voxel.mjs';
import { BUILDINGS, buildBuilding } from './models/buildings.mjs';

const out = new URL('../../public/assets/buildings/', import.meta.url).pathname;
const metaFile = out + 'buildings.json';
const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile)) : {};
const only = process.argv[2];
for (const spec of BUILDINGS) {
  if (only && !spec.key.startsWith(only)) continue;
  const t0 = Date.now();
  const { part, doors, colliders, maxZ } = buildBuilding(spec);
  const W = spec.w * 16, D = spec.d * 16;
  const margin = 20;
  const cw = 2 * (W + D) + 2 * margin + Math.ceil(maxZ * 2.2);
  const ch = (W + D) + 2 * maxZ + 2 * margin;
  const ox = 2 * D + margin, oy = 2 * maxZ + margin;
  const res = render({ width: cw, height: ch, ox, oy, items: [{ part }], layers: ['base'], outline: true, shadow: 'separate', shadowAlpha: 78, edgeThreshold: 4 });
  const b = bounds([res.layers.base, res.shadow]);
  const w = b.x1 - b.x0 + 3, h = b.y1 - b.y0 + 3;
  crop(res.layers.base, b.x0 - 1, b.y0 - 1, w, h).save(out + `bld_${spec.key}.png`);
  crop(res.shadow, b.x0 - 1, b.y0 - 1, w, h).save(out + `bld_${spec.key}_shadow.png`);
  meta[spec.key] = {
    w: spec.w, d: spec.d, width: w, height: h, originX: ox - (b.x0 - 1), originY: oy - (b.y0 - 1),
    doors, solid: spec.solid !== false, colliders: colliders || null, interior: spec.interior ?? null,
  };
  console.log(spec.key, w, 'x', h, Date.now() - t0, 'ms');
}
fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2));

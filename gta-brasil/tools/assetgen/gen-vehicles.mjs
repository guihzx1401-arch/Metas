// Renderiza 32 rotações de cada veículo em folhas de sprites + metadados.
import fs from 'node:fs';
import { render, matRotZ, Sheet, bounds, crop } from './lib/voxel.mjs';
import { buildVehicle, VEHICLE_SPECS } from './models/vehicle.mjs';

const out = new URL('../../public/assets/vehicles/', import.meta.url).pathname;
const DIRS = 32;
const meta = {};
const only = process.argv[2];
for (const name of Object.keys(VEHICLE_SPECS)) {
  if (only && only !== name) continue;
  const t0 = Date.now();
  const spec = VEHICLE_SPECS[name];
  const part = buildVehicle(name);
  const size = Math.ceil(Math.hypot(spec.L, spec.W) * 2.2 + 140);
  const C = { w: size, h: size, ox: size / 2, oy: size / 2 + 20 };
  const frames = [];
  for (let d = 0; d < DIRS; d++) {
    const res = render({
      width: C.w, height: C.h, ox: C.ox, oy: C.oy, items: [{ part }], world: matRotZ(d * Math.PI * 2 / DIRS),
      layers: ['base', 'paint', 'lights'], outline: true, outlineLayer: 'base', shadow: 'inline', shadowAlpha: 75,
    });
    frames.push(res.layers);
  }
  const all = frames.flatMap((f) => [f.base, f.paint, f.lights]);
  const b = bounds(all);
  const fw = b.x1 - b.x0 + 3, fh = b.y1 - b.y0 + 3;
  const cols = 8, rows = DIRS / cols;
  const sheets = { base: new Sheet(cols, rows, fw, fh), paint: new Sheet(cols, rows, fw, fh), lights: new Sheet(cols, rows, fw, fh) };
  frames.forEach((f, i) => {
    for (const l of Object.keys(sheets)) sheets[l].put(i, crop(f[l], b.x0 - 1, b.y0 - 1, fw, fh));
  });
  for (const l of Object.keys(sheets)) {
    if (l === 'lights' && !spec.police) continue;
    sheets[l].img.save(out + `veh_${name}_${l}.png`);
  }
  meta[name] = {
    label: spec.label, frameW: fw, frameH: fh, dirs: DIRS, cols,
    originX: C.ox - (b.x0 - 1), originY: C.oy - (b.y0 - 1),
    length: spec.L / 16, width: spec.W / 16, hasLights: !!spec.police,
  };
  console.log(name, fw, fh, Date.now() - t0, 'ms');
}
const metaFile = out + 'vehicles.json';
const prev = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile)) : {};
fs.writeFileSync(metaFile, JSON.stringify({ ...prev, ...meta }, null, 2));

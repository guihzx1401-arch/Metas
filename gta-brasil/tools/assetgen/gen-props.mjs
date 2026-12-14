// Renderiza objetos para um atlas único (props.png + props.json com frames e âncoras)
import fs from 'node:fs';
import { render, bounds, crop } from './lib/voxel.mjs';
import { RGBAImage } from './lib/image.mjs';
import { PROPS, buildSemaforo } from './models/props.mjs';

const out = new URL('../../public/assets/props/', import.meta.url).pathname;
const C = { w: 320, h: 320, ox: 140, oy: 250 };
const items = [];
function add(name, part, collide) {
  const res = render({ width: C.w, height: C.h, ox: C.ox, oy: C.oy, items: [{ part }], layers: ['base'], outline: true, shadow: 'inline', shadowAlpha: 70 });
  const img = res.layers.base;
  const b = bounds([img]);
  const w = b.x1 - b.x0 + 3, h = b.y1 - b.y0 + 3;
  items.push({ name, img: crop(img, b.x0 - 1, b.y0 - 1, w, h), w, h, ax: C.ox - (b.x0 - 1), ay: C.oy - (b.y0 - 1), collide });
}
for (const [name, def] of Object.entries(PROPS)) add(name, def.build(), def.collide);
for (const axis of ['x', 'y']) for (let s = 0; s < 3; s++) add(`semaforo_${axis}_${s}`, buildSemaforo(axis, s), { r: 0.1 });

// empacotamento simples por prateleiras
const ATW = 1024;
let x = 0, y = 0, rowH = 0;
for (const it of items) {
  if (x + it.w > ATW) { x = 0; y += rowH + 1; rowH = 0; }
  it.x = x; it.y = y; x += it.w + 1; rowH = Math.max(rowH, it.h);
}
const atlas = new RGBAImage(ATW, y + rowH + 1);
const frames = {};
for (const it of items) {
  atlas.blit(it.img, it.x, it.y);
  frames[it.name] = { frame: { x: it.x, y: it.y, w: it.w, h: it.h }, anchor: { x: it.ax / it.w, y: it.ay / it.h }, collide: it.collide };
}
atlas.save(out + 'props.png');
// formato JSON-Hash do Phaser + metadados próprios
const phaser = { frames: {}, meta: { image: 'props.png', size: { w: atlas.width, h: atlas.height }, scale: 1 } };
for (const [k, f] of Object.entries(frames)) phaser.frames[k] = { frame: f.frame, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, ...{ w: f.frame.w, h: f.frame.h } }, sourceSize: { w: f.frame.w, h: f.frame.h }, anchor: f.anchor };
fs.writeFileSync(out + 'props.json', JSON.stringify(phaser));
fs.writeFileSync(out + 'props_meta.json', JSON.stringify(Object.fromEntries(Object.entries(frames).map(([k, f]) => [k, { anchor: f.anchor, collide: f.collide }])), null, 2));
console.log('props:', items.length, 'atlas', atlas.width, 'x', atlas.height);

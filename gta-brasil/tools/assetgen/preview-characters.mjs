// Gera uma imagem de pré-visualização (camadas compostas e tingidas, ampliadas 3x)
import { PNG } from 'pngjs';
import fs from 'node:fs';
import { RGBAImage } from './lib/image.mjs';
const dir = new URL('../../public/assets/characters/', import.meta.url).pathname;
const meta = JSON.parse(fs.readFileSync(dir + 'characters.json'));
const load = (n) => PNG.sync.read(fs.readFileSync(dir + `char_${n}.png`));
const L = { base: load('base'), skin: load('skin'), shirt: load('shirt'), pants: load('pants'), hair: load('hair_' + (process.argv[3] || 'short')) };
const tints = { base: [255, 255, 255], skin: [200, 140, 100], shirt: [60, 150, 70], pants: [50, 70, 120], hair: [40, 28, 20] };
const frames = (process.argv[2] || '0,1,3,5,9,15,16,19,20').split(',').map(Number);
const { w, h } = meta.cell;
const S = 3;
const out = new RGBAImage(frames.length * w * S, 8 * h * S);
for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.set(x, y, 96, 120, 70);
for (let d = 0; d < 8; d++) frames.forEach((f, fi) => {
  const idx = d * meta.framesPerDir + f;
  const cx = (idx % meta.framesPerDir) * w, cy = Math.floor(idx / meta.framesPerDir) * h;
  for (const ln of ['base', 'skin', 'pants', 'shirt', 'hair']) {
    const img = L[ln], t = tints[ln];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = ((cy + y) * img.width + cx + x) * 4;
      const a = img.data[i + 3]; if (!a) continue;
      for (let sy = 0; sy < S; sy++) for (let sx = 0; sx < S; sx++)
        out.blend((fi * w + x) * S + sx, (d * h + y) * S + sy, img.data[i] * t[0] / 255, img.data[i + 1] * t[1] / 255, img.data[i + 2] * t[2] / 255, a);
    }
  }
});
out.save(process.argv[4] || '/tmp/claude-0/s/451030780382/scratchpad/chars.png');

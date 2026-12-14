import { PNG } from 'pngjs';
import fs from 'node:fs';
import { RGBAImage } from './lib/image.mjs';
const dir = new URL('../../public/assets/vehicles/', import.meta.url).pathname;
const meta = JSON.parse(fs.readFileSync(dir + 'vehicles.json'));
const colors = { popular: [200, 40, 40], sedan: [70, 90, 140], suv: [40, 40, 44], pickup: [220, 220, 215], police: [240, 240, 240], taxi: [245, 245, 240], truck: [230, 180, 40] };
const frames = [0, 4, 8, 12, 16, 20, 24, 28];
const names = Object.keys(meta);
const cw = 400, ch = 280, S = 1;
const out = new RGBAImage(frames.length * cw, names.length * ch);
for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) out.set(x, y, 110, 110, 112);
names.forEach((n, ri) => {
  const m = meta[n];
  const layers = ['base', 'paint'].map((l) => PNG.sync.read(fs.readFileSync(dir + `veh_${n}_${l}.png`)));
  frames.forEach((f, fi) => {
    const cx = (f % m.cols) * m.frameW, cy = Math.floor(f / m.cols) * m.frameH;
    layers.forEach((img, li) => {
      const t = li === 1 ? colors[n] : [255, 255, 255];
      for (let y = 0; y < m.frameH; y++) for (let x = 0; x < m.frameW; x++) {
        const i = ((cy + y) * img.width + cx + x) * 4; const a = img.data[i + 3]; if (!a) continue;
        out.blend(fi * cw + x, ri * ch + y, img.data[i] * t[0] / 255, img.data[i + 1] * t[1] / 255, img.data[i + 2] * t[2] / 255, a);
      }
    });
  });
});
out.save('/tmp/claude-0/s/451030780382/scratchpad/vehicles.png');

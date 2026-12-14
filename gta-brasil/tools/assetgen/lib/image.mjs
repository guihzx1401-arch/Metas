// Imagem RGBA simples + gravação PNG (pngjs). Usada por todos os geradores de assets.
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

export class RGBAImage {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }
  idx(x, y) { return (y * this.width + x) * 4; }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.width && y < this.height; }
  get(x, y) {
    if (!this.inside(x, y)) return [0, 0, 0, 0];
    const i = this.idx(x, y);
    const d = this.data;
    return [d[i], d[i + 1], d[i + 2], d[i + 3]];
  }
  set(x, y, r, g, b, a = 255) {
    if (!this.inside(x, y)) return;
    const i = this.idx(x, y);
    this.data[i] = r; this.data[i + 1] = g; this.data[i + 2] = b; this.data[i + 3] = a;
  }
  blend(x, y, r, g, b, a) {
    if (!this.inside(x, y)) return;
    const i = this.idx(x, y);
    const d = this.data;
    const sa = a / 255;
    const da = d[i + 3] / 255;
    const oa = sa + da * (1 - sa);
    if (oa <= 0) return;
    d[i] = (r * sa + d[i] * da * (1 - sa)) / oa;
    d[i + 1] = (g * sa + d[i + 1] * da * (1 - sa)) / oa;
    d[i + 2] = (b * sa + d[i + 2] * da * (1 - sa)) / oa;
    d[i + 3] = oa * 255;
  }
  blit(src, dx, dy) {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const i = src.idx(x, y);
        const a = src.data[i + 3];
        if (a === 0) continue;
        this.blend(dx + x, dy + y, src.data[i], src.data[i + 1], src.data[i + 2], a);
      }
    }
  }
  save(file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const png = new PNG({ width: this.width, height: this.height });
    png.data = Buffer.from(this.data.buffer);
    fs.writeFileSync(file, PNG.sync.write(png));
  }
}

// Hash determinístico para ruído de textura
export function hash3(x, y, z = 0, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 144269504) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return ((h >>> 0) % 10000) / 10000;
}

export function hexToRgb(hex) {
  const v = parseInt(hex.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function shade(c, f) {
  return [Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f)];
}

export function mix(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

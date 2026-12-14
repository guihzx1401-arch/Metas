// Teste de separação de eixos (SAT) para caixas orientadas (veículos) e retângulos alinhados (mundo).
const tmpA = [], tmpB = [];

export function obbCorners(cx, cy, heading, hl, hw, out = []) {
  const fx = Math.cos(heading), fy = Math.sin(heading);
  const rx = -fy, ry = fx;
  out.length = 0;
  out.push(cx + fx * hl + rx * hw, cy + fy * hl + ry * hw);
  out.push(cx + fx * hl - rx * hw, cy + fy * hl - ry * hw);
  out.push(cx - fx * hl - rx * hw, cy - fy * hl - ry * hw);
  out.push(cx - fx * hl + rx * hw, cy - fy * hl + ry * hw);
  return out;
}

export function rectCorners(r, out = []) {
  out.length = 0;
  out.push(r.x, r.y, r.x + r.w, r.y, r.x + r.w, r.y + r.h, r.x, r.y + r.h);
  return out;
}

function project(pts, ax, ay) {
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    const d = pts[i] * ax + pts[i + 1] * ay;
    if (d < min) min = d; if (d > max) max = d;
  }
  return [min, max];
}

// Retorna {nx, ny, depth} (normal empurrando A para fora de B) ou null
export function satPolys(a, b, axes) {
  let best = Infinity, bx = 0, by = 0;
  for (let i = 0; i < axes.length; i += 2) {
    const ax = axes[i], ay = axes[i + 1];
    const [a0, a1] = project(a, ax, ay);
    const [b0, b1] = project(b, ax, ay);
    const o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= 0) return null;
    if (o < best) { best = o; bx = ax; by = ay; }
  }
  // orienta a normal de B para A
  let acx = 0, acy = 0, bcx = 0, bcy = 0;
  for (let i = 0; i < a.length; i += 2) { acx += a[i]; acy += a[i + 1]; }
  for (let i = 0; i < b.length; i += 2) { bcx += b[i]; bcy += b[i + 1]; }
  acx /= a.length / 2; acy /= a.length / 2; bcx /= b.length / 2; bcy /= b.length / 2;
  if ((acx - bcx) * bx + (acy - bcy) * by < 0) { bx = -bx; by = -by; }
  return { nx: bx, ny: by, depth: best };
}

export function obbVsRect(v, r) {
  obbCorners(v.x, v.y, v.heading, v.halfL, v.halfW, tmpA);
  rectCorners(r, tmpB);
  const fx = Math.cos(v.heading), fy = Math.sin(v.heading);
  return satPolys(tmpA, tmpB, [fx, fy, -fy, fx, 1, 0, 0, 1]);
}

export function obbVsObb(a, b) {
  obbCorners(a.x, a.y, a.heading, a.halfL, a.halfW, tmpA);
  const pb = obbCorners(b.x, b.y, b.heading, b.halfL, b.halfW, []);
  const fa = [Math.cos(a.heading), Math.sin(a.heading)], fb = [Math.cos(b.heading), Math.sin(b.heading)];
  return satPolys(tmpA, pb, [fa[0], fa[1], -fa[1], fa[0], fb[0], fb[1], -fb[1], fb[0]]);
}

// Círculo (personagem) contra caixa orientada; retorna vetor de empurrão ou null
export function circleVsObb(px, py, radius, v) {
  const fx = Math.cos(v.heading), fy = Math.sin(v.heading);
  const dx = px - v.x, dy = py - v.y;
  const lf = dx * fx + dy * fy, lr = -dx * fy + dy * fx;
  const cf = Math.max(-v.halfL, Math.min(v.halfL, lf));
  const cr = Math.max(-v.halfW, Math.min(v.halfW, lr));
  let ex = lf - cf, ey = lr - cr;
  let d = Math.hypot(ex, ey);
  if (d >= radius) return null;
  if (d < 1e-4) { // centro dentro da caixa: empurra pela menor saída
    const outF = v.halfL - Math.abs(lf), outR = v.halfW - Math.abs(lr);
    if (outF < outR) { ex = Math.sign(lf) || 1; ey = 0; d = 0; return push(ex, ey, outF + radius); }
    ex = 0; ey = Math.sign(lr) || 1; return push(ex, ey, outR + radius);
  }
  return push(ex / d, ey / d, radius - d);
  function push(lx, ly, depth) {
    return { nx: lx * fx - ly * fy, ny: lx * fy + ly * fx, depth };
  }
}

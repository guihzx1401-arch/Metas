// Conversão entre o espaço lógico (física, cartesiano) e a tela isométrica 2:1.
// tela.x = lx - ly ; tela.y = (lx + ly) / 2 - altura
export const Iso = {
  toScreen(lx, ly, lz = 0, out = { x: 0, y: 0 }) {
    out.x = lx - ly;
    out.y = (lx + ly) * 0.5 - lz;
    return out;
  },
  toLogic(sx, sy, out = { x: 0, y: 0 }) {
    out.x = sy + sx * 0.5;
    out.y = sy - sx * 0.5;
    return out;
  },
  depth(lx, ly) {
    return lx + ly;
  },
  // vetor de direção na tela (ex.: WASD) -> direção lógica normalizada
  screenDirToLogic(dx, dy) {
    const lx = dx * 0.5 + dy;
    const ly = dy - dx * 0.5;
    const len = Math.hypot(lx, ly);
    return len > 0 ? { x: lx / len, y: ly / len } : { x: 0, y: 0 };
  },
  // índice de direção (0..7) a partir de um ângulo lógico; 0 = +x lógico (sudeste na tela)
  dirIndex(angle) {
    const a = Math.round(angle / (Math.PI / 4));
    return ((a % 8) + 8) % 8;
  },
};

// Interações contextuais (tecla E). Cada interagível: { x, y, r, label: () => string, action: () => void,
// enabled?: () => bool, inVehicle?: bool (também funciona dirigindo), onFoot?: bool (default true) }
export class InteractionSystem {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
    this.providers = [];  // funções que retornam interagíveis dinâmicos (NPCs, veículos)
    this.current = null;
  }
  add(item) { this.items.push(item); return item; }
  addProvider(fn) { this.providers.push(fn); }
  update(px, py, inVehicle) {
    let best = null, bd = Infinity;
    const check = (it) => {
      if (inVehicle && !it.inVehicle) return;
      if (!inVehicle && it.onFoot === false) return;
      const d = Math.hypot(it.x - px, it.y - py);
      if (d > (it.r || 28)) return;
      if (it.enabled && !it.enabled()) return;
      const score = d - (it.priority || 0);
      if (score < bd) { bd = score; best = it; }
    };
    for (const it of this.items) if (Math.abs(it.x - px) < 200 && Math.abs(it.y - py) < 200) check(it);
    for (const p of this.providers) for (const it of p(px, py)) check(it);
    this.current = best;
    return best;
  }
  trigger() {
    if (!this.current) return false;
    this.current.action();
    return true;
  }
}

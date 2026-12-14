// Inventário com peso máximo. Usado pelo jogador e pelos porta-malas.
import { ITEMS } from '../data/items.js';

export class Inventory {
  constructor(capacity, items = []) {
    this.capacity = capacity;
    this.items = items.map((i) => ({ ...i }));
  }
  weight() { return this.items.reduce((s, i) => s + (ITEMS[i.id]?.weight || 0) * i.qty, 0); }
  count(id) { return this.items.find((i) => i.id === id)?.qty || 0; }
  canAdd(id, qty = 1) { return this.weight() + (ITEMS[id]?.weight || 0) * qty <= this.capacity + 1e-6; }
  add(id, qty = 1) {
    if (!ITEMS[id] || !this.canAdd(id, qty)) return false;
    const e = this.items.find((i) => i.id === id);
    if (e) e.qty += qty; else this.items.push({ id, qty });
    return true;
  }
  remove(id, qty = 1) {
    const e = this.items.find((i) => i.id === id);
    if (!e || e.qty < qty) return false;
    e.qty -= qty;
    if (e.qty <= 0) this.items = this.items.filter((i) => i !== e);
    return true;
  }
  toJSON() { return this.items.map((i) => ({ ...i })); }
}

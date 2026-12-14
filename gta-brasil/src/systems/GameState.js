// Estado persistente da partida (jogador, economia, propriedades, veículos, missões).
import { PLAYER } from '../config/constants.js';
import { Inventory } from './Inventory.js';
import { MAX_CARRY_WEIGHT } from '../data/items.js';
import { PRESETS } from '../data/characters.js';

export class GameState {
  constructor(data = null) {
    const d = data || {};
    const p = d.player || {};
    this.player = {
      name: p.name || PRESETS[0].name,
      appearance: { ...PRESETS[0], ...(p.appearance || {}) },
      x: p.x ?? null, y: p.y ?? null,
      health: p.health ?? PLAYER.MAX_HEALTH,
      stamina: p.stamina ?? PLAYER.MAX_STAMINA,
      money: p.money ?? PLAYER.START_MONEY,
      interior: p.interior || null,
    };
    this.inventory = new Inventory(MAX_CARRY_WEIGHT, p.inventory || [{ id: 'agua', qty: 1 }, { id: 'pao_queijo', qty: 2 }]);
    this.properties = d.properties || [];
    this.vehicles = d.vehicles || {};          // estado de veículos persistentes, por uid
    this.ownedVehicles = d.ownedVehicles || []; // uids dos veículos do jogador
    this.missions = d.missions || { completed: [], active: null, stage: 0, data: {} };
    this.stats = d.stats || { deliveries: 0, distanceKm: 0, playtime: 0, earned: 0 };
    this.clock = d.clock ?? 8 * 60; // minutos do dia
    this.lastVehicle = d.lastVehicle || null;
    this.zone = d.zone || 'Vale Sombrio';
  }
  addMoney(v) {
    this.player.money = Math.max(0, Math.round(this.player.money + v));
    if (v > 0) this.stats.earned += v;
    return this.player.money;
  }
  spend(v) {
    if (this.player.money < v) return false;
    this.player.money -= Math.round(v);
    return true;
  }
  toJSON() {
    return {
      version: 1,
      player: { ...this.player, inventory: this.inventory.toJSON() },
      properties: this.properties,
      vehicles: this.vehicles,
      ownedVehicles: this.ownedVehicles,
      missions: this.missions,
      stats: this.stats,
      clock: this.clock,
      lastVehicle: this.lastVehicle,
      zone: this.zone,
    };
  }
}

// Instância ativa compartilhada entre cenas
let current = null;
export const State = {
  get() { return current; },
  set(s) { current = s; return s; },
  newGame(appearance, name) {
    current = new GameState();
    current.player.appearance = { ...appearance };
    current.player.name = name;
    return current;
  },
};

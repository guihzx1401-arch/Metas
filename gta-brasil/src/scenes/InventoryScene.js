// Inventário do jogador (usar/largar itens) e porta-malas de veículos (transferência entre os dois).
import Phaser from 'phaser';
import { overlayBase, closeOverlay } from './overlay.js';
import { button, text, fmtMoney } from '../ui/widgets.js';
import { State } from '../systems/GameState.js';
import { ITEMS } from '../data/items.js';
import { VEHICLE_STATS } from '../vehicles/VehicleCatalog.js';
import { AudioManager } from '../audio/AudioManager.js';
import { COLORS } from '../config/constants.js';

export class InventoryScene extends Phaser.Scene {
  constructor() { super('Inventory'); }
  init(d) { this.fromKey = d.from; this.trunk = d.trunk || null; }
  create() {
    this.st = State.get();
    const wide = !!this.trunk;
    this.o = overlayBase(this, wide ? 'PORTA-MALAS' : 'INVENTÁRIO', wide ? 900 : 520, 520);
    this.msg = text(this, this.o.cx, this.o.y + this.o.h - 84, '', 14, '#7fe0a6').setOrigin(0.5);
    button(this, this.o.cx, this.o.y + this.o.h - 40, 200, 44, 'Fechar (I / Esc)', () => closeOverlay(this), { primary: true, size: 15 });
    this.input.keyboard.on('keydown-ESC', () => closeOverlay(this));
    this.input.keyboard.on('keydown-I', () => closeOverlay(this));
    this.content = this.add.container(0, 0);
    this.render();
  }
  render() {
    this.content.removeAll(true);
    const o = this.o, st = this.st, inv = st.inventory;
    const colW = this.trunk ? (o.w - 60) / 2 : o.w - 40;
    const cols = [{ inv, title: `Você — ${inv.weight().toFixed(1)} / ${inv.capacity} kg · ${fmtMoney(st.player.money)}`, x: o.x + 20, own: true }];
    if (this.trunk) cols.push({ inv: this.trunk.trunk, title: `${VEHICLE_STATS[this.trunk.model].name} — ${this.trunk.trunk.weight().toFixed(1)} / ${this.trunk.trunk.capacity} kg`, x: o.x + 40 + colW, own: false });
    for (const c of cols) {
      this.content.add(text(this, c.x, o.y + 62, c.title, 14, COLORS.muted));
      if (!c.inv.items.length) this.content.add(text(this, c.x + 10, o.y + 100, 'Vazio', 15, '#5d6472'));
      c.inv.items.slice(0, 7).forEach((it, i) => {
        const def = ITEMS[it.id];
        const y = o.y + 92 + i * 50;
        const g = this.add.graphics(); g.fillStyle(0x1c2230, 1); g.fillRoundedRect(c.x, y, colW, 44, 8);
        const t = text(this, c.x + 12, y + 5, `${def.name}  x${it.qty}`, 15, '#ffffff', { fontStyle: 'bold' });
        const d = text(this, c.x + 12, y + 25, `${def.desc} (${def.weight} kg)`, 11, COLORS.muted);
        this.content.add([g, t, d]);
        if (c.own) {
          if (this.trunk) this.content.add(button(this, c.x + colW - 50, y + 22, 84, 32, 'Guardar →', () => this.move(it.id, inv, this.trunk.trunk), { size: 12 }));
          else {
            const usable = def.type === 'consumivel' || def.type === 'ferramenta';
            this.content.add(button(this, c.x + colW - 130, y + 22, 70, 32, 'Usar', () => this.use(it.id), { size: 13, enabled: usable, primary: true }));
            this.content.add(button(this, c.x + colW - 48, y + 22, 76, 32, 'Largar', () => this.drop(it.id), { size: 13, enabled: def.type !== 'missao' }));
          }
        } else this.content.add(button(this, c.x + colW - 50, y + 22, 84, 32, '← Pegar', () => this.move(it.id, this.trunk.trunk, inv), { size: 12 }));
      });
    }
  }
  move(id, from, to) {
    if (!to.canAdd(id)) { AudioManager.play('error'); this.msg.setText('Sem espaço / peso máximo atingido.'); return; }
    from.remove(id); to.add(id); AudioManager.play('click');
    this.render();
  }
  drop(id) { this.st.inventory.remove(id); this.msg.setText(`${ITEMS[id].name} descartado.`); this.render(); }
  use(id) {
    const def = ITEMS[id], p = this.st.player, e = def.effect || {};
    if (e.fuel || e.repair) {
      const world = this.scene.get('World');
      const pl = world?.player;
      const v = pl && (pl.vehicle || world.nearestVehicle(pl.x, pl.y, 90));
      if (this.fromKey !== 'World' || !v) { AudioManager.play('error'); this.msg.setText('Use perto de um veículo.'); return; }
      if (e.fuel) v.fuel = Math.min(v.stats.fuelCap, v.fuel + e.fuel);
      if (e.repair) v.health = Math.min(100, v.health + e.repair);
      AudioManager.play(e.fuel ? 'fuel' : 'repair');
      this.msg.setText(e.fuel ? `+${e.fuel} L no tanque.` : 'Veículo parcialmente consertado.');
    } else {
      if (e.health) p.health = Math.min(100, p.health + e.health);
      if (e.stamina) p.stamina = Math.min(100, p.stamina + e.stamina);
      AudioManager.play('eat');
      this.msg.setText(`Você usou: ${def.name}`);
    }
    this.st.inventory.remove(id);
    this.render();
  }
}

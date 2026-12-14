// Lojas (itens e roupas) e serviços (oficina: conserto e pintura; hospital: tratamento).
import Phaser from 'phaser';
import { overlayBase, closeOverlay } from './overlay.js';
import { button, text, fmtMoney, listNav } from '../ui/widgets.js';
import { State } from '../systems/GameState.js';
import { ITEMS } from '../data/items.js';
import { SHOPS, SERVICES } from '../data/shops.js';
import { VEHICLE_STATS } from '../vehicles/VehicleCatalog.js';
import { AudioManager } from '../audio/AudioManager.js';
import { COLORS } from '../config/constants.js';

export class ShopScene extends Phaser.Scene {
  constructor() { super('Shop'); }
  init(d) { this.fromKey = d.from; this.shopId = d.shop; this.service = d.service; }
  create() {
    this.st = State.get();
    const title = this.shopId ? SHOPS[this.shopId].name.toUpperCase() : this.service === 'oficina' ? 'OFICINA DO NENÉM' : 'HOSPITAL MUNICIPAL';
    this.o = overlayBase(this, title, 620, 560);
    this.money = text(this, this.o.cx, this.o.y + 56, '', 15, '#7fe0a6', { fontStyle: 'bold' }).setOrigin(0.5, 0);
    this.msg = text(this, this.o.cx, this.o.y + this.o.h - 84, '', 14, '#f2c230').setOrigin(0.5);
    button(this, this.o.cx, this.o.y + this.o.h - 40, 200, 44, 'Sair (Esc)', () => closeOverlay(this), { primary: true, size: 15 });
    this.input.keyboard.on('keydown-ESC', () => closeOverlay(this));
    this.content = this.add.container(0, 0);
    this.nav = listNav(this);  // setas/W/S escolhem a linha, Enter/Espaço compram
    this.render();
  }
  refreshMoney() { this.money.setText(`Seu dinheiro: ${fmtMoney(this.st.player.money)}`); }
  say(t, ok = true) { this.msg.setText(t); AudioManager.play(ok ? 'buy' : 'error'); }
  render() {
    this.content.removeAll(true);
    this.rowBtns = [];
    this.refreshMoney();
    if (this.shopId) { const s = SHOPS[this.shopId]; if (s.kind === 'roupas') this.renderClothes(s); else this.renderItems(s); }
    else if (this.service === 'oficina') this.renderGarage();
    else if (this.service === 'hospital') this.renderHospital();
    this.nav.set(this.rowBtns);
  }
  row(i, title, sub, btnLabel, fn, enabled = true, swatch = null) {
    const o = this.o, y = o.y + 88 + i * 50;
    const g = this.add.graphics(); g.fillStyle(0x1c2230, 1); g.fillRoundedRect(o.x + 20, y, o.w - 40, 44, 8);
    const x0 = swatch ? o.x + 66 : o.x + 34;
    const parts = [g, text(this, x0, y + 5, title, 15, '#ffffff', { fontStyle: 'bold' }), text(this, x0, y + 25, sub, 11, COLORS.muted)];
    if (swatch) parts.push(this.add.rectangle(o.x + 44, y + 22, 26, 26, parseInt(swatch.replace('#', ''), 16)).setStrokeStyle(1, 0x000000));
    const b = button(this, o.x + o.w - 90, y + 22, 120, 34, btnLabel, fn, { size: 13, primary: true, enabled });
    parts.push(b);
    this.rowBtns.push(b);
    this.content.add(parts);
  }
  renderItems(s) {
    s.stock.forEach(([id, price], i) => {
      const def = ITEMS[id];
      this.row(i, `${def.name} — ${fmtMoney(price)}`, `${def.desc} · ${def.weight} kg · você tem ${this.st.inventory.count(id)}`, 'Comprar', () => this.buyItem(id, price));
    });
  }
  buyItem(id, price) {
    const st = this.st;
    if (!st.inventory.canAdd(id)) return this.say('Inventário cheio (peso máximo).', false);
    if (!st.spend(price)) return this.say('Dinheiro insuficiente.', false);
    st.inventory.add(id);
    this.say(`Comprado: ${ITEMS[id].name}`);
    this.emitMission('buy', { shop: this.shopId, item: id });
    this.render();
  }
  renderClothes(s) {
    const a = this.st.player.appearance;
    s.stock.slice(0, 8).forEach(([slot, color, name, price], i) => {
      const owned = a[slot] === color;
      this.row(i, `${name} — ${fmtMoney(price)}`, slot === 'shirt' ? 'Parte de cima' : 'Parte de baixo', owned ? 'Vestindo' : 'Comprar', () => {
        if (!this.st.spend(price)) return this.say('Dinheiro insuficiente.', false);
        a[slot] = color;
        this.say(`Você agora veste: ${name}`);
        this.emitMission('buy', { shop: this.shopId, item: name });
        this.render();
      }, !owned, color);
    });
  }
  garageVehicle() {
    const world = this.scene.get('World');
    if (!world || !world.vehicleByUid) return null;
    const uid = this.st.lastVehicle;
    const v = uid && world.vehicleByUid(uid);
    if (!v) return null;
    const shop = world.buildings.find((b) => b.props.service === 'oficina');
    const dx = v.x - (shop.x0 + shop.x1) / 2, dy = v.y - (shop.y0 + shop.y1) / 2;
    return Math.hypot(dx, dy) < 420 ? v : null;
  }
  renderGarage() {
    const v = this.garageVehicle();
    const o = this.o;
    if (!v) {
      this.content.add(text(this, o.cx, o.y + 140, 'Neném: "Cadê o carro? Estaciona ele aqui\nna frente da oficina que eu dou um jeito."', 17, '#ffffff', { align: 'center' }).setOrigin(0.5));
      return;
    }
    const S = SERVICES.oficina;
    const name = VEHICLE_STATS[v.model].name;
    const cost = Math.ceil((100 - v.health) * S.repairPerPoint);
    this.row(0, `Consertar ${name} — ${fmtMoney(cost)}`, `Estado atual: ${Math.round(v.health)}%`, v.health >= 99.5 ? 'Perfeito' : 'Consertar', () => {
      if (!this.st.spend(cost)) return this.say('Dinheiro insuficiente.', false);
      v.health = 100;
      if (v.smoke) { v.smoke.destroy(); v.smoke = null; }
      AudioManager.play('repair');
      this.say('Veículo consertado!');
      this.render();
    }, v.health < 99.5);
    this.content.add(text(this, o.x + 24, o.y + 150, `Pintura personalizada — ${fmtMoney(S.paintPrice)}`, 15, COLORS.muted));
    S.paintColors.forEach((c, i) => {
      const x = o.x + 50 + (i % 9) * 60, y = o.y + 200;
      const sw = this.add.rectangle(x, y, 44, 44, parseInt(c.replace('#', ''), 16)).setStrokeStyle(v.color === c ? 3 : 1, v.color === c ? 0xf2c230 : 0x000000).setInteractive({ useHandCursor: true });
      sw.on('pointerdown', () => {
        if (v.color === c) return;
        if (!this.st.spend(S.paintPrice)) return this.say('Dinheiro insuficiente.', false);
        v.setColor(c);
        this.say('Pintura nova! Ficou show.');
        this.render();
      });
      this.content.add(sw);
    });
  }
  renderHospital() {
    const p = this.st.player;
    const price = SERVICES.hospital.healPrice;
    this.row(0, `Tratamento completo — ${fmtMoney(price)}`, `Sua vida: ${Math.round(p.health)}%`, p.health >= 100 ? 'Saudável' : 'Tratar', () => {
      if (!this.st.spend(price)) return this.say('Dinheiro insuficiente.', false);
      p.health = 100; p.stamina = 100;
      this.say('Você foi tratado e está novinho em folha.');
      this.render();
    }, p.health < 100);
  }
  emitMission(name, payload) {
    const m = this.registry.get('missions');
    if (!m) return;
    const dlg = m.event(name, payload);
    if (dlg) this.time.delayedCall(10, () => { closeOverlay(this); const g = this.scene.get(this.fromKey); g.dialog ? g.dialog(dlg) : g.showDialog(dlg); });
  }
}

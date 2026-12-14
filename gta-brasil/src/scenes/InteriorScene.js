// Interiores (casa, loja, oficina, serviços). Carrega um mapa Tiled pequeno, a "casca" de paredes
// em corte e os móveis; o jogador anda livremente e interage com balcões, cama e geladeira.
import Phaser from 'phaser';
import { loadTiledMap } from '../world/MapLoader.js';
import { Iso } from '../world/IsoMath.js';
import { Player } from '../entities/Player.js';
import { Pedestrian } from '../entities/Pedestrian.js';
import { InputController } from '../systems/InputController.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';
import { State } from '../systems/GameState.js';
import { Settings } from '../systems/Settings.js';
import { SHOPS } from '../data/shops.js';
import { AudioManager } from '../audio/AudioManager.js';
import { TILE } from '../config/constants.js';

const CLERKS = {
  oficina: { name: 'Neném (mecânico)', look: { skin: '#8d5a3b', hair: '#1c140f', hairStyle: 'cap', shirt: '#1f4e9c', pants: '#2c3e66' } },
  hospital: { name: 'Enfermeira Joana', look: { skin: '#d9a07a', hair: '#3b2416', hairStyle: 'long', shirt: '#e8e6df', pants: '#e8e6df' } },
  delegacia: { name: 'Escrivão Pereira', look: { skin: '#b97a52', hair: '#1c140f', hairStyle: 'short', shirt: '#2c3e66', pants: '#1d2a44' } },
  concessionaria: { name: 'Vendedor Robson', look: { skin: '#f1c6a5', hair: '#6b4325', hairStyle: 'short', shirt: '#e8e6df', pants: '#3b3b3f' } },
};

export class InteriorScene extends Phaser.Scene {
  constructor() { super('Interior'); }
  init(data) { this.mapKey = data.mapKey; this.ctx = data.ctx || {}; }
  create() {
    this.state = State.get();
    this.modal = false;
    this.world = loadTiledMap(this, 'map_' + this.mapKey);
    this.collision = this.world.collision;
    const shellKey = this.world.mapProps.shell;
    const meta = this.cache.json.get('meta_buildings')[shellKey];
    const w = meta.w * TILE, d = meta.d * TILE;
    // paredes do fundo
    const c = Iso.toScreen(0, 0);
    this.add.image(c.x - meta.originX, c.y - meta.originY, 'bld_' + shellKey).setOrigin(0, 0).setDepth(-1e6);
    // paredes invisíveis (limites do cômodo), com vão na saída
    const exit = this.world.spawns.find((s) => s.type === 'exit');
    this.collision.addRect(-20, -20, w + 40, 20, 'wall');
    this.collision.addRect(-20, 0, 20, d, 'wall');
    this.collision.addRect(w, 0, 20, d, 'wall');
    this.collision.addRect(-20, d, exit.x - 24 + 20, 20, 'wall');
    this.collision.addRect(exit.x + 24, d, w - exit.x - 24 + 20, 20, 'wall');
    this.collision.addRect(exit.x - 40, d + 34, 80, 20, 'wall');

    const sp = this.world.spawns.find((s) => s.type === 'player_spawn');
    this.player = new Player(this, sp.x, sp.y, this.state);
    this.physics.add.collider(this.player.zone, this.collision.group);
    this.events.on('postupdate', () => this.player.sync());
    this.inputCtl = new InputController(this);
    this.interactions = new InteractionSystem(this);

    // atendente atrás do balcão
    const counter = this.world.props.find((p) => p.props.interact && p.props.interact !== 'dormir' && p.props.interact !== 'geladeira');
    const shop = this.ctx.shop ? SHOPS[this.ctx.shop] : null;
    const clerkInfo = shop ? { name: shop.clerk, look: { skin: '#b97a52', hair: '#3b2416', hairStyle: 'short', shirt: '#b8262a', pants: '#2c3e66' } } : CLERKS[this.ctx.service];
    if (counter && clerkInfo) {
      this.clerk = new Pedestrian(this, counter.x, counter.y - 22, clerkInfo.look, { state: 'idle', name: clerkInfo.name });
      this.clerk.dir = 2; this.clerk.sprite.update(0, 'idle', 2); this.clerk.sprite.setLogicPosition(this.clerk.x, this.clerk.y);
    }
    for (const p of this.world.props) {
      const kind = p.props.interact;
      if (!kind) continue;
      this.interactions.add({ x: p.x, y: p.y + (kind === 'dormir' ? 0 : 20), r: 40, label: () => this.labelFor(kind), action: () => this.act(kind) });
    }
    this.interactions.add({ x: exit.x, y: exit.y - 8, r: 26, label: () => 'Sair', action: () => this.leave() });

    const cam = this.cameras.main;
    cam.setZoom(Settings.get('zoom') * 1.15);
    const center = Iso.toScreen(w / 2, d / 2);
    cam.centerOn(center.x, center.y - 30);
    this.camTarget = { x: center.x, y: center.y };
    cam.startFollow(this.camTarget, true, 0.08, 0.08);
    cam.fadeIn(250);
    this.game.events.emit('zone', this.ctx.label || (this.mapKey === 'interior_casa' ? 'Casa' : 'Interior'));
    this.scene.bringToTop('UI');
    this.events.on('resume', () => { this.player.sprite.setAppearance(this.state.player.appearance); });
    if (this.clerk) this.time.delayedCall(400, () => this.clerk.say(shop ? 'Bem-vindo! Posso ajudar?' : 'Olá! Em que posso ajudar?'));
  }

  labelFor(kind) {
    switch (kind) {
      case 'dormir': return 'Dormir e salvar o jogo';
      case 'geladeira': return 'Pegar água na geladeira';
      case 'comprar': return `Comprar — ${SHOPS[this.ctx.shop]?.name || 'Loja'}`;
      case 'oficina': return 'Falar com o mecânico (consertos e pintura)';
      case 'atendimento':
        if (this.ctx.service === 'hospital') return 'Atendimento médico';
        if (this.ctx.service === 'concessionaria') return 'Falar com o vendedor';
        return 'Falar com o atendente';
      default: return 'Interagir';
    }
  }

  act(kind) {
    const st = this.state;
    if (kind === 'dormir') {
      st.player.health = 100; st.player.stamina = 100;
      st.clock = (Math.floor(st.clock / 60) + 8) * 60 % 1440;
      this.openOverlay('SaveLoad', { mode: 'save', title: 'Dormir e salvar' });
      return;
    }
    if (kind === 'geladeira') {
      if (st.inventory.add('agua')) { AudioManager.play('click'); this.notify('Você pegou uma água mineral.'); } else this.notify('Inventário cheio.');
      return;
    }
    if (kind === 'comprar') { this.openOverlay('Shop', { shop: this.ctx.shop }); return; }
    if (kind === 'oficina') { this.openOverlay('Shop', { service: 'oficina' }); return; }
    if (kind === 'atendimento') {
      if (this.ctx.service === 'hospital') { this.openOverlay('Shop', { service: 'hospital' }); return; }
      if (this.ctx.service === 'concessionaria') {
        this.dialog([['Robson', 'Os carros à venda estão no pátio aqui na frente.'], ['Robson', 'Chegue perto de um deles e aperte E para comprar. Aceitamos dinheiro vivo!']]);
        return;
      }
      this.dialog([['Escrivão Pereira', 'Boa tarde. A delegacia está atendendo normalmente.'], ['Escrivão Pereira', 'Dica: o Posto Vale fica no Setor de Serviços e o hospital ao lado. Dirija com cuidado!']]);
    }
  }

  notify(t) { this.game.events.emit('notify', t); }
  dialog(lines) { this.modal = true; this.game.events.emit('dialog', lines, () => { this.modal = false; }); }
  openOverlay(key, data = {}) {
    this.scene.pause('Interior');
    this.scene.launch(key, { ...data, from: 'Interior' });
    this.scene.bringToTop(key);
  }

  leave() {
    AudioManager.play('door');
    this.cameras.main.fadeOut(200);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.player.destroy();
      if (this.clerk) this.clerk.destroy();
      this.scene.stop('Interior');
      this.scene.wake('World', {});
    });
  }

  update(time, deltaMs) {
    const dt = Math.min(0.05, deltaMs / 1000);
    const input = this.inputCtl;
    if (!this.modal) {
      if (input.justPressed('pause')) { this.openOverlay('Pause'); return; }
      if (input.justPressed('inventory')) { this.openOverlay('Inventory'); return; }
      if (input.justPressed('interact')) this.interactions.trigger();
      input.justPressed('vehicle');
      this.player.update(dt, input);
    } else this.player.body.setVelocity(0, 0);
    if (this.clerk) this.clerk.update(dt, { scene: this });
    this.interactions.update(this.player.x, this.player.y, false);
    const s = Iso.toScreen(this.player.x, this.player.y);
    this.camTarget.x = s.x; this.camTarget.y = s.y - 24;
    this.state.clock = (this.state.clock + dt) % 1440;
  }
}

// Cena do mundo aberto (Vale Sombrio): integra mapa, jogador, veículos, trânsito, pedestres,
// interações, missões, câmera e salvamento.
import Phaser from 'phaser';
import { loadTiledMap } from '../world/MapLoader.js';
import { Iso } from '../world/IsoMath.js';
import { Player } from '../entities/Player.js';
import { Pedestrian } from '../entities/Pedestrian.js';
import { Vehicle, collideVehicles } from '../vehicles/Vehicle.js';
import { VEHICLE_STATS } from '../vehicles/VehicleCatalog.js';
import { PedestrianSystem, randomAppearance } from '../systems/PedestrianSystem.js';
import { TrafficSystem } from '../systems/TrafficSystem.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';
import { InputController } from '../systems/InputController.js';
import { MissionManager } from '../missions/MissionManager.js';
import { State } from '../systems/GameState.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { Settings } from '../systems/Settings.js';
import { SERVICES } from '../data/shops.js';
import { AudioManager } from '../audio/AudioManager.js';
import { DEPTH, VEHICLE_ENTER_RADIUS, PLAYER } from '../config/constants.js';

const HOUSE_PRICES = { barraco: 9000, casa: 45000, sobrado: 85000 };
const fmt = (v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR');

export class WorldScene extends Phaser.Scene {
  constructor() { super('World'); }

  create() {
    this.state = State.get();
    const st = this.state;
    this.modal = false;
    this.world = loadTiledMap(this, 'map_vale_sombrio');
    this.collision = this.world.collision;
    this.buildings = this.world.buildings;
    this.inputCtl = new InputController(this);

    // ---- veículos ----
    this.vehicles = [];
    for (const vs of this.world.vehicles) {
      const uid = vs.id || `map_${vs.tiledId}`;
      const saved = st.vehicles[uid];
      if (saved && saved.sold) continue;
      const data = saved ? { ...saved } : { model: vs.model, x: vs.x, y: vs.y, heading: Phaser.Math.DegToRad(vs.heading || 0), color: vs.color, locked: vs.locked, owner: vs.owner, forsale: vs.forsale };
      this.addVehicle(new Vehicle(this, { ...data, uid }));
    }
    for (const [uid, data] of Object.entries(st.vehicles)) if (uid.startsWith('own_') && !this.vehicles.some((v) => v.uid === uid)) this.addVehicle(new Vehicle(this, { ...data, uid }));

    // ---- jogador ----
    const sp = this.world.spawns.find((s) => s.type === 'player_spawn');
    const px = st.player.x ?? sp.x, py = st.player.y ?? sp.y;
    this.player = new Player(this, px, py, st);
    this.physics.add.collider(this.player.zone, this.collision.group);
    this.events.on('postupdate', () => this.player.sync());

    // ---- NPCs ----
    this.peds = new PedestrianSystem(this, this.world.pedNodes, this.world.spawns.filter((s) => s.type === 'chat'));
    this.peds.spawnChatters();
    const tz = this.world.spawns.find((s) => s.name === 'tio_ze');
    this.tioZe = this.peds.add(new Pedestrian(this, tz.x, tz.y, { skin: '#8d5a3b', hair: '#f0f0f0', hairStyle: 'cap', shirt: tz.shirt || '#c98a2a', pants: '#3b3b3f' }, { state: 'idle', role: 'missao', name: 'Tio Zé', persistent: true }));
    this.tioZe.dir = 6; this.tioZe.sprite.update(0, 'idle', 6);

    // ---- trânsito ----
    this.traffic = new TrafficSystem(this, this.world.trafficNodes, this.world.signals);

    // ---- missões ----
    this.missions = new MissionManager(this.game, st);
    this.registry.set('missions', this.missions);
    this.setupMissionHandlers();

    // ---- interações ----
    this.interactions = new InteractionSystem(this);
    this.setupInteractions();

    // ---- marcadores de objetivo ----
    this.marker = this.add.image(0, 0, 'ui_marker').setOrigin(0.5, 1).setDepth(DEPTH.MARKER).setVisible(false);
    this.ring = this.add.image(0, 0, 'ui_ring').setDepth(DEPTH.SHADOW + 1).setVisible(false);

    // ---- câmera ----
    const cam = this.cameras.main;
    const sb = this.world.screenBounds;
    cam.setBounds(sb.x, sb.y, sb.w, sb.h);
    cam.setRoundPixels(true);
    this.camTarget = { x: 0, y: 0 };
    this.updateCamTarget();
    cam.startFollow(this.camTarget, true, 0.12, 0.12);
    this.baseZoom = Settings.get('zoom');
    cam.setZoom(this.baseZoom);
    this.offSettings = Settings.onChange((k, v) => { if (k === 'zoom') this.baseZoom = v; });

    // ---- eventos ----
    this.events.on('player-punch', (pl) => {
      const f = pl.facing;
      if (this.peds.punchAt(pl.x, pl.y, f.x, f.y)) AudioManager.play('punch');
    });
    this.events.on('player-died', () => this.onPlayerDied());
    this.events.on('vehicle-impact', (v, force) => this.traffic.onImpact(v, force));
    this.events.on('notify', (t) => this.game.events.emit('notify', t));
    this.events.on('wake', (sys, data) => this.onWake(data));
    this.events.once('shutdown', () => this.cleanup());

    this.cullTimer = 0;
    this.saveTimer = 0;
    this.currentZone = null;
    this.cullables = [
      ...this.buildings.map((b) => ({ b, x: b.left, y: b.top, w: b.width, h: b.height, set: (v) => b.setVisible(v) })),
      ...this.world.props.map((p) => { const bb = p.img.getBounds(); return { x: bb.x, y: bb.y, w: bb.width, h: bb.height, set: (v) => p.img.setVisible(v) }; }),
    ];

    if (!this.scene.isActive('UI')) this.scene.launch('UI');
    this.scene.bringToTop('UI');
    AudioManager.stopMusic();
    AudioManager.startMusic('world');
    AudioManager.startAmbience();
    this.missions.emit();
    this.game.events.emit('notify', `Bem-vindo a Vale Sombrio, ${st.player.name}!`);
    if (!this.missions.active && !this.missions.isDone('chegada')) this.missions.start('chegada');
    this.cull(true);
  }

  // ------------------------------------------------------------ veículos
  addVehicle(v) { this.vehicles.push(v); return v; }
  removeVehicle(v) {
    const i = this.vehicles.indexOf(v);
    if (i >= 0) this.vehicles.splice(i, 1);
    v.destroy();
  }
  vehicleByUid(uid) { return this.vehicles.find((v) => v.uid === uid); }
  nearestVehicle(px, py, maxDist) {
    let best = null, bd = maxDist;
    for (const v of this.vehicles) {
      const dp = v.doorPoint();
      const d = Math.min(Math.hypot(dp.x - px, dp.y - py), Math.hypot(v.x - px, v.y - py) - Math.min(v.halfL, v.halfW));
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  tryVehicleToggle() {
    const pl = this.player;
    if (pl.vehicle) { pl.exitVehicle(this.collision); return; }
    if (pl.downTimer > 0 || pl.busy) return;
    const v = this.nearestVehicle(pl.x, pl.y, VEHICLE_ENTER_RADIUS);
    if (!v) return;
    if (v.forsale) { this.notify(`À venda por ${fmt(v.forsale)}. Aperte E perto do veículo para comprar.`); return; }
    if (v.driver === 'ai') { this.carjack(v); return; }
    if (v.locked && v.owner !== 'player') {
      this.notify('Veículo trancado. Forçando a porta... (fique parado)');
      pl.startBusy('Forçando a porta', 3, () => { v.locked = false; AudioManager.play('car_door'); this.notify('Porta destrancada!'); this.peds.panic(v.x, v.y, 150); });
      return;
    }
    this.enterVehicle(v);
  }
  enterVehicle(v) {
    this.player.enterVehicle(v);
    this.state.lastVehicle = v.uid;
    const dlg = this.missions.event('enter_vehicle', { uid: v.uid });
    if (dlg) this.showDialog(dlg);
    if (v.fuel <= 0) this.notify('Sem combustível!');
  }
  carjack(v) {
    // motorista sai e foge
    const spot = v.exitCandidates()[1];
    const p = this.peds.add(new Pedestrian(this, spot.x, spot.y, randomAppearance(), { state: 'flee' }));
    p.timer = 6; p.fleeFrom = { x: this.player.x, y: this.player.y }; p.say('Leva, leva! Não me machuca!');
    v.ai = null; v.driver = null; v.vx *= 0.2; v.vy *= 0.2;
    const i = this.traffic.cars.indexOf(v); if (i >= 0) this.traffic.cars.splice(i, 1);
    this.peds.panic(v.x, v.y, 200, p);
    this.enterVehicle(v);
  }

  // ------------------------------------------------------------ missões
  setupMissionHandlers() {
    const h = this.missions.handlers;
    h.giveCar = () => {
      const v = this.vehicleByUid('carro_tio_ze');
      if (v) { v.owner = 'player'; v.locked = false; v.fuel = Math.min(v.fuel, 4); }
      if (!this.state.ownedVehicles.includes('carro_tio_ze')) this.state.ownedVehicles.push('carro_tio_ze');
      this.state.inventory.add('chave_tio');
      this.notify('Você recebeu: Chave do carro do Tio Zé');
    };
    h.pickDestination = (data) => {
      const houses = this.buildings.filter((b) => b.meta.interior === 'casa' && b.id !== 'casa_tio_ze' && b.doorPoints().length);
      const pl = this.player;
      const far = houses.filter((b) => { const d = b.doorPoints()[0]; return Math.hypot(d.x - pl.x, d.y - pl.y) > 900; });
      const b = Phaser.Utils.Array.GetRandom(far.length ? far : houses);
      const d = b.doorPoints()[0];
      data.destino = { x: d.x + d.ox * 14, y: d.y + d.oy * 14, label: `uma casa em ${this.world.zoneAt(d.x, d.y) || 'Vale Sombrio'}` };
      this.state.inventory.add('pedido');
    };
    h.payDelivery = (data, timer) => {
      this.state.inventory.remove('pedido');
      this.state.stats.deliveries++;
      return 90 + Math.max(0, Math.round(timer || 0));
    };
    h.onFail = (id) => { if (id === 'entregas') this.state.inventory.remove('pedido', this.state.inventory.count('pedido')); };
  }

  locate(t) {
    if (!t) return null;
    if (t.npc === 'tio_ze') return { x: this.tioZe.x, y: this.tioZe.y };
    if (t.vehicle) { const v = this.vehicleByUid(t.vehicle); return v ? { x: v.x, y: v.y } : null; }
    if (t.service === 'posto') { const p = this.world.props.find((pp) => pp.props.interact === 'abastecer'); return p ? { x: p.x, y: p.y } : null; }
    if (t.shop) { const b = this.buildings.find((bb) => bb.props.shop === t.shop); if (b) { const d = b.doorPoints()[0]; return { x: d.x, y: d.y }; } }
    if (t.x !== undefined) return { x: t.x, y: t.y };
    return null;
  }

  // ------------------------------------------------------------ interações
  setupInteractions() {
    const st = this.state;
    const I = this.interactions;
    for (const b of this.buildings) {
      const interior = b.meta.interior;
      if (!interior) continue;
      b.doorPoints().forEach((d) => {
        const shop = b.props.shop, service = b.props.service;
        if (interior === 'casa') {
          const kind = b.model.split('_')[0];
          const price = HOUSE_PRICES[kind] || 0;
          const owned = () => st.properties.includes(b.id) || b.props.owner === 'tio_ze';
          I.add({
            x: d.x, y: d.y, r: 26,
            label: () => (owned() ? (b.props.owner === 'tio_ze' ? 'Entrar na casa do Tio Zé' : 'Entrar em casa') : price ? `Comprar esta casa — ${fmt(price)}` : 'Casa particular (trancada)'),
            action: () => {
              if (owned()) return this.enterInterior(b, d, 'interior_casa', { house: b.id });
              if (!price) return this.notify('A porta está trancada.');
              this.confirm(`Comprar esta casa por ${fmt(price)}?\nVocê poderá entrar, dormir e salvar o jogo nela.`, () => {
                if (!st.spend(price)) { AudioManager.play('error'); return this.notify('Dinheiro insuficiente.'); }
                st.properties.push(b.id); AudioManager.play('buy'); this.notify('Casa comprada! Ela agora é sua.');
              });
            },
          });
        } else {
          const map = interior === 'loja' ? 'interior_loja' : interior === 'oficina' ? 'interior_oficina' : 'interior_servico';
          I.add({ x: d.x, y: d.y, r: 28, label: () => `Entrar: ${b.label || 'Estabelecimento'}`, action: () => this.enterInterior(b, d, map, { shop, service, label: b.label }) });
          if (shop === 'lanchonete') {
            I.add({
              x: d.x + (d.ox ? 0 : 26), y: d.y + (d.oy ? 0 : 26), r: 22, priority: 2,
              enabled: () => this.missions.isUnlocked('entregas') && !this.missions.active,
              label: () => 'Trabalho: Entregas da Lanchonete',
              action: () => { if (this.missions.start('entregas')) this.notify('Pedido coletado! Entregue antes do tempo acabar.'); },
            });
          }
        }
      });
    }
    // bombas de combustível
    for (const p of this.world.props.filter((pp) => pp.props.interact === 'abastecer')) {
      I.add({
        x: p.x, y: p.y, r: 70, inVehicle: true,
        label: () => { const v = this.fuelTarget(p); if (v && v.stats.fuelCap - v.fuel < 0.5) return `${VEHICLE_STATS[v.model].name}: tanque cheio`; return v ? `Abastecer ${VEHICLE_STATS[v.model].name} — ${fmt(this.fuelCost(v))}` : 'Bomba de combustível (traga um veículo)'; },
        action: () => this.refuel(p),
      });
    }
    // NPCs
    I.addProvider((px, py) => {
      const out = [];
      for (const p of this.peds.peds) {
        if (p.state === 'inside' || p.state === 'down' || p.state === 'flee') continue;
        if (Math.abs(p.x - px) > 60 || Math.abs(p.y - py) > 60) continue;
        if (p === this.tioZe) out.push({ x: p.x, y: p.y, r: 50, priority: 4, label: () => 'Conversar com Tio Zé', action: () => this.talkTioZe() });
        else out.push({ x: p.x, y: p.y, r: 24, label: () => 'Cumprimentar', action: () => { p.say(['Opa, tudo bem?', 'Bom dia!', 'E aí!', 'Fala, meu querido!'][Math.floor(Math.random() * 4)]); p.dir = Iso.dirIndex(Math.atan2(py - p.y, px - p.x)); } });
      }
      return out;
    });
    // veículos: porta-malas e compra
    I.addProvider((px, py) => {
      const out = [];
      for (const v of this.vehicles) {
        if (Math.abs(v.x - px) > 140 || Math.abs(v.y - py) > 140 || v.driver) continue;
        if (v.forsale) {
          const dp = v.doorPoint();
          out.push({ x: dp.x, y: dp.y, r: 40, priority: 3, label: () => `Comprar ${VEHICLE_STATS[v.model].name} — ${fmt(v.forsale)}`, action: () => this.buyVehicle(v) });
          continue;
        }
        const tp = v.trunkPoint();
        out.push({
          x: tp.x, y: tp.y, r: 22, label: () => (v.locked && v.owner !== 'player' ? 'Porta-malas trancado' : 'Abrir porta-malas'),
          action: () => { if (v.locked && v.owner !== 'player') return this.notify('Está trancado.'); this.openTrunk(v); },
        });
      }
      return out;
    });
  }

  talkTioZe() {
    this.tioZe.dir = Iso.dirIndex(Math.atan2(this.player.y - this.tioZe.y, this.player.x - this.tioZe.x));
    const dlg = this.missions.event('talk', { npc: 'tio_ze' });
    if (dlg) return this.showDialog(dlg);
    const lines = this.missions.isDone('chegada')
      ? [['Tio Zé', 'Precisando de grana? O Bigode da lanchonete sempre tem entrega pra fazer.'], ['Tio Zé', 'E se cansar, a cama lá dentro é toda sua.']]
      : [['Tio Zé', 'Faz o que te pedi, depois a gente conversa!']];
    this.showDialog(lines);
  }

  fuelTarget(pump) {
    const pv = this.player.vehicle;
    if (pv && Math.hypot(pv.x - pump.x, pv.y - pump.y) < 110) return pv;
    const lv = this.state.lastVehicle && this.vehicleByUid(this.state.lastVehicle);
    if (lv && !lv.driver && Math.hypot(lv.x - pump.x, lv.y - pump.y) < 110) return lv;
    return null;
  }
  fuelCost(v) { return Math.ceil((v.stats.fuelCap - v.fuel) * SERVICES.abastecer.pricePerLiter); }
  refuel(pump) {
    const v = this.fuelTarget(pump);
    if (!v) return this.notify('Estacione um veículo perto da bomba para abastecer.');
    const missing = v.stats.fuelCap - v.fuel;
    if (missing < 0.5) return this.notify('O tanque já está cheio.');
    const price = SERVICES.abastecer.pricePerLiter;
    const liters = Math.min(missing, this.state.player.money / price);
    if (liters < 0.5) { AudioManager.play('error'); return this.notify('Dinheiro insuficiente.'); }
    this.state.spend(Math.ceil(liters * price));
    v.fuel += liters;
    AudioManager.play('fuel');
    this.notify(`Abastecido: ${liters.toFixed(1)} L por ${fmt(Math.ceil(liters * price))}`);
    const dlg = this.missions.event('refuel');
    if (dlg) this.showDialog(dlg);
  }
  buyVehicle(v) {
    const name = VEHICLE_STATS[v.model].name;
    this.confirm(`Comprar ${name} por ${fmt(v.forsale)}?`, () => {
      if (!this.state.spend(v.forsale)) { AudioManager.play('error'); return this.notify('Dinheiro insuficiente.'); }
      // o veículo vira propriedade do jogador (uid persistente próprio)
      const data = { ...v.serialize(), forsale: 0, owner: 'player', locked: false, fuel: v.stats.fuelCap };
      const uid = `own_${Date.now().toString(36)}`;
      this.state.vehicles[v.uid] = { ...v.serialize(), x: -9999, y: -9999, sold: true };
      this.removeVehicle(v);
      const nv = this.addVehicle(new Vehicle(this, { ...data, uid }));
      this.state.ownedVehicles.push(uid);
      this.state.lastVehicle = uid;
      AudioManager.play('buy');
      this.notify(`Parabéns! O ${name} agora é seu.`);
      return nv;
    });
  }
  openTrunk(v) {
    this.openOverlay('Inventory', { trunk: v });
  }

  // ------------------------------------------------------------ interiores
  enterInterior(b, door, mapKey, ctx = {}) {
    if (this.player.vehicle) return;
    AudioManager.play('door');
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.state.player.x = this.player.x; this.state.player.y = this.player.y;
      this.returnPoint = { x: door.x + door.ox * 10, y: door.y + door.oy * 10 };
      this.scene.sleep('World');
      this.scene.run('Interior', { mapKey, ctx: { ...ctx, buildingId: b.id, label: b.label } });
      this.scene.bringToTop('UI');
    });
  }
  onWake(data = {}) {
    const p = this.returnPoint;
    if (p) this.player.setPosition(p.x, p.y);
    if (data.respawn) this.player.setPosition(data.respawn.x, data.respawn.y);
    this.cameras.main.fadeIn(250, 0, 0, 0);
    this.player.sprite.setAppearance(this.state.player.appearance);
    this.scene.bringToTop('UI');
    this.missions.emit();
  }

  // ------------------------------------------------------------ UI helpers
  notify(t) { this.game.events.emit('notify', t); }
  showDialog(lines, onDone) {
    this.modal = true;
    this.game.events.emit('dialog', lines, () => { this.modal = false; if (onDone) onDone(); });
  }
  confirm(text, onYes) {
    this.modal = true;
    this.game.events.emit('confirm', text, (ok) => { this.modal = false; if (ok) onYes(); });
  }
  openOverlay(key, data = {}) {
    this.scene.pause('World');
    this.scene.launch(key, { ...data, from: 'World' });
    this.scene.bringToTop(key);
  }

  onPlayerDied() {
    if (this.dying) return;
    this.dying = true;
    const pl = this.player;
    if (pl.vehicle) pl.exitVehicle(this.collision);
    const cost = Math.min(this.state.player.money, Math.max(100, Math.round(this.state.player.money * 0.1)));
    this.cameras.main.fadeOut(1200, 60, 0, 0);
    this.game.events.emit('big-message', 'VOCÊ DESMAIOU', `Levado ao Hospital Municipal. Despesas médicas: ${fmt(cost)}`);
    this.time.delayedCall(1400, () => {
      this.state.spend(cost);
      this.state.player.health = PLAYER.MAX_HEALTH;
      this.state.player.stamina = PLAYER.MAX_STAMINA;
      if (this.missions.active) this.missions.fail('Você desmaiou.');
      const h = this.world.spawns.find((s) => s.name === 'hospital');
      pl.downTimer = 0;
      pl.setPosition(h.x, h.y);
      this.cameras.main.fadeIn(800);
      this.dying = false;
    });
  }

  // ------------------------------------------------------------ salvar
  collectSave() {
    const st = this.state;
    st.player.x = Math.round(this.player.x); st.player.y = Math.round(this.player.y);
    if (this.player.vehicle) {
      const c = this.player.vehicle.exitCandidates().find((p) => this.collision.isFree(p.x, p.y, 7));
      if (c) { st.player.x = Math.round(c.x); st.player.y = Math.round(c.y); }
    }
    for (const v of this.vehicles) if (v.persistent) st.vehicles[v.uid] = v.serialize();
    return st.toJSON();
  }
  async saveTo(slot) {
    const data = this.collectSave();
    data.location = this.currentZone || 'Vale Sombrio';
    await SaveSystem.save(slot, data);
    return data;
  }

  // ------------------------------------------------------------ loop
  updateCamTarget() {
    const s = Iso.toScreen(this.player.x, this.player.y);
    this.camTarget.x = s.x; this.camTarget.y = s.y - 20;
  }

  cull(force = false) {
    const v = this.cameras.main.worldView;
    const m = 260;
    const x0 = v.x - m, y0 = v.y - m, x1 = v.right + m, y1 = v.bottom + m;
    for (const c of this.cullables) c.set(c.x < x1 && c.x + c.w > x0 && c.y < y1 && c.y + c.h > y0);
  }

  update(time, deltaMs) {
    const dt = Math.min(0.05, deltaMs / 1000);
    const st = this.state;
    const input = this.inputCtl;
    const pl = this.player;

    if (!this.modal && !this.dying) {
      if (input.justPressed('pause')) { this.openOverlay('Pause'); return; }
      if (input.justPressed('inventory')) { this.openOverlay('Inventory'); return; }
      if (input.justPressed('vehicle')) this.tryVehicleToggle();
      if (input.justPressed('interact')) this.interactions.trigger();
      if (input.justPressed('map')) this.game.events.emit('toggle-map');
      pl.update(dt, input);
    } else {
      pl.body.setVelocity(0, 0);
      if (pl.vehicle) pl.vehicle.control(0, 0, true);
    }

    // veículos
    const near = [];
    for (const v of this.vehicles) {
      const d = Math.abs(v.x - pl.x) + Math.abs(v.y - pl.y);
      if (d < 3200 || v.driver === 'player') { v.update(dt); near.push(v); }
    }
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
      const a = near[i], b = near[j];
      if (Math.abs(a.x - b.x) > 200 || Math.abs(a.y - b.y) > 200) continue;
      if (a.speed < 1 && b.speed < 1) continue;
      collideVehicles(a, b);
    }
    pl.collideVehicles(near);
    this.peds.checkVehicles(near);

    this.traffic.update(dt, pl.x, pl.y);
    this.peds.update(dt, pl.x, pl.y);
    // separação jogador x pedestres
    if (pl.onFoot) for (const p of this.peds.peds) {
      if (p.state === 'inside') continue;
      const dx = pl.zone.x - p.x, dy = pl.zone.y - p.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 10) { p.x -= (dx / d) * (10 - d) * 0.5; p.y -= (dy / d) * (10 - d) * 0.5; }
    }
    // veículos abandonados longe
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i];
      if (!v.persistent && !v.driver && !v.ai && Math.hypot(v.x - pl.x, v.y - pl.y) > 3000) this.removeVehicle(v);
    }

    // interações
    this.interactions.update(pl.x, pl.y, !!pl.vehicle);

    // transparência dos prédios que escondem o jogador
    const hx = pl.vehicle ? pl.vehicle.x : pl.x, hy = pl.vehicle ? pl.vehicle.y : pl.y;
    for (const b of this.buildings) {
      if (!b.visible && b.visible !== undefined) continue;
      b.targetAlpha = b.occludes(hx, hy, pl.vehicle ? 40 : 64) ? 0.35 : 1;
      b.updateFade(dt);
    }

    // missões
    this.missions.update(dt);
    const obj = this.missions.objective();
    const tgt = obj ? this.locate(obj.target) : null;
    this.objectiveTarget = tgt;
    if (tgt) {
      const s = Iso.toScreen(tgt.x, tgt.y);
      this.marker.setVisible(true).setPosition(s.x, s.y - 70 + Math.sin(time / 200) * 4);
      this.ring.setVisible(true).setPosition(s.x, s.y).setScale(1 + Math.sin(time / 300) * 0.08);
      if (obj.radius && Math.hypot(tgt.x - pl.x, tgt.y - pl.y) < obj.radius + (pl.vehicle ? 30 : 0)) this.missions.event('arrive');
    } else { this.marker.setVisible(false); this.ring.setVisible(false); }

    // zona atual
    const zone = this.world.zoneAt(pl.x, pl.y);
    if (zone && zone !== this.currentZone) { this.currentZone = zone; st.zone = zone; this.game.events.emit('zone', zone); }

    // relógio: 1 minuto do jogo = 1 segundo real
    st.clock = (st.clock + dt) % 1440;
    st.stats.playtime += dt;

    // câmera e zoom dinâmico
    this.updateCamTarget();
    const cam = this.cameras.main;
    let z = this.baseZoom;
    if (pl.vehicle) z = this.baseZoom * (0.82 - 0.25 * Math.min(1, pl.vehicle.speed / 900));
    cam.setZoom(cam.zoom + (z - cam.zoom) * Math.min(1, dt * 2));

    this.cullTimer -= dt;
    if (this.cullTimer <= 0) { this.cullTimer = 0.2; this.cull(); }

    // salvamento automático a cada 3 minutos
    this.saveTimer += dt;
    if (this.saveTimer > 180) { this.saveTimer = 0; this.saveTo('auto').then(() => this.notify('Jogo salvo automaticamente.')); }
  }

  cleanup() {
    if (this.offSettings) this.offSettings();
    this.player?.destroy();
    this.peds?.destroy();
    AudioManager.stopAmbience();
  }
}

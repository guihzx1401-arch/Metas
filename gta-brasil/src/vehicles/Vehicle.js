// Veículo: física arcade própria (espaço lógico), visual em camadas (base + pintura tingível + giroflex),
// combustível, danos, portas trancadas, porta-malas.
import Phaser from 'phaser';
import { Iso } from '../world/IsoMath.js';
import { VEHICLE_STATS } from './VehicleCatalog.js';
import { obbVsRect, obbVsObb } from './VehiclePhysics.js';
import { Inventory } from '../systems/Inventory.js';
import { TRUNK_CAPACITY } from '../data/items.js';
import { AudioManager } from '../audio/AudioManager.js';
import { TILE } from '../config/constants.js';

const TWO_PI = Math.PI * 2;
const hex = (c) => parseInt(String(c).replace('#', ''), 16);
let uidCounter = 1;

export class Vehicle {
  constructor(scene, o) {
    this.scene = scene;
    this.model = o.model;
    this.uid = o.uid || `veh_${Date.now().toString(36)}_${uidCounter++}`;
    this.stats = VEHICLE_STATS[o.model];
    this.meta = scene.cache.json.get('meta_vehicles')[o.model];
    this.halfL = (this.meta.length * TILE) / 2;
    this.halfW = (this.meta.width * TILE) / 2;
    this.x = o.x; this.y = o.y;
    this.heading = o.heading || 0;
    this.vx = 0; this.vy = 0; this.angVel = 0;
    this.color = o.color || '#c8c8c4';
    this.fuel = o.fuel ?? this.stats.fuelCap * (0.35 + Math.random() * 0.5);
    this.health = o.health ?? 100;
    this.locked = !!o.locked;
    this.owner = o.owner || null;
    this.forsale = o.forsale || 0;
    this.persistent = o.persistent !== false;
    this.trunk = new Inventory(TRUNK_CAPACITY[o.model] || 30, o.trunk || []);
    this.driver = null;       // 'player' | 'ai' | null
    this.ai = null;           // controlador de trânsito
    this.siren = false;
    this.throttle = 0; this.steer = 0; this.brakeInput = 0; this.handbrake = false;
    this.lastImpact = 0;

    // visual
    const ox = this.meta.originX / this.meta.frameW, oy = this.meta.originY / this.meta.frameH;
    this.container = scene.add.container(0, 0);
    this.base = scene.add.sprite(0, 0, `veh_${o.model}_base`, 0).setOrigin(ox, oy);
    this.paint = scene.add.sprite(0, 0, `veh_${o.model}_paint`, 0).setOrigin(ox, oy);
    this.container.add([this.base, this.paint]);
    if (this.meta.hasLights) {
      this.lights = scene.add.sprite(0, 0, `veh_${o.model}_lights`, 0).setOrigin(ox, oy).setTint(0x777777);
      this.container.add(this.lights);
    }
    this.setColor(this.color);
    this.smoke = null;
    this.sync();
  }

  get speed() { return Math.hypot(this.vx, this.vy); }
  get forwardSpeed() { return this.vx * Math.cos(this.heading) + this.vy * Math.sin(this.heading); }
  get wrecked() { return this.health <= 0; }

  setColor(c) { this.color = c; this.paint.setTint(hex(c)); }

  frameIndex() {
    const dirs = this.meta.dirs;
    let a = this.heading % TWO_PI; if (a < 0) a += TWO_PI;
    return Math.round(a / (TWO_PI / dirs)) % dirs;
  }

  sync() {
    const p = Iso.toScreen(this.x, this.y);
    this.container.setPosition(p.x, p.y);
    this.container.setDepth(Iso.depth(this.x, this.y));
    const f = this.frameIndex();
    this.base.setFrame(f); this.paint.setFrame(f);
    if (this.lights) this.lights.setFrame(f);
    if (this.smoke) { this.smoke.setPosition(p.x, p.y - 14); this.smoke.setDepth(this.container.depth + 1); }
  }

  // Controles: throttle -1..1 (negativo = freio/ré), steer -1..1, handbrake bool
  control(throttle, steer, handbrake) { this.throttle = throttle; this.steer = steer; this.handbrake = handbrake; }

  update(dt) {
    if (this.ai && this.ai.kinematic) { this.sync(); return; }
    const s = this.stats;
    const fx = Math.cos(this.heading), fy = Math.sin(this.heading);
    const rx = -fy, ry = fx;
    let vF = this.vx * fx + this.vy * fy;
    let vR = this.vx * rx + this.vy * ry;
    const driving = this.driver && !this.wrecked;
    let thr = driving ? this.throttle : 0;
    if (driving && this.fuel <= 0) thr = Math.min(0, thr);
    const dmgFactor = 0.55 + 0.45 * (this.health / 100);

    if (thr > 0) {
      if (vF < -15) vF += s.brake * dt;
      else vF += s.accel * thr * dmgFactor * dt * Math.max(0.15, 1 - vF / (s.maxSpeed * dmgFactor));
    } else if (thr < 0) {
      if (vF > 15) vF -= s.brake * -thr * dt;
      else { vF -= s.reverse * -thr * dt; vF = Math.max(vF, -s.maxSpeed * 0.3); }
    } else {
      const roll = (this.driver ? 90 : 700) * dt;
      vF -= Math.sign(vF) * Math.min(Math.abs(vF), roll);
    }
    if (this.handbrake) vF -= Math.sign(vF) * Math.min(Math.abs(vF), 420 * dt);
    // aderência lateral (derrapagem com freio de mão)
    const grip = this.handbrake ? 1.6 : s.grip;
    vR *= Math.exp(-grip * dt);
    // direção
    const sp = Math.abs(vF);
    const steerFactor = Math.min(1, sp / 140) * (1 - 0.5 * Math.min(1, sp / s.maxSpeed));
    const targetAng = driving ? this.steer * s.turnRate * steerFactor * Math.sign(vF) * (this.handbrake ? 1.35 : 1) : 0;
    this.angVel += (targetAng - this.angVel) * Math.min(1, dt * 10);
    this.heading += this.angVel * dt;
    this.vx = fx * vF + rx * vR;
    this.vy = fy * vF + ry * vR;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (driving && thr !== 0) this.fuel = Math.max(0, this.fuel - s.consumption * Math.abs(thr) * (0.3 + sp / s.maxSpeed) * dt);
    else if (driving) this.fuel = Math.max(0, this.fuel - s.consumption * 0.04 * dt);

    this.collideWorld();
    this.updateDamageFx();
    this.sync();
  }

  collideWorld() {
    const r = Math.max(this.halfL, this.halfW) + 4;
    const cw = this.scene.collision;
    // limites do mapa
    this.x = Phaser.Math.Clamp(this.x, r, cw.width - r);
    this.y = Phaser.Math.Clamp(this.y, r, cw.height - r);
    const rects = cw.query(this.x - r, this.y - r, this.x + r, this.y + r);
    for (const rect of rects) {
      const hit = obbVsRect(this, rect);
      if (hit) this.resolve(hit, 0.25);
    }
  }

  resolve(hit, restitution) {
    this.x += hit.nx * hit.depth;
    this.y += hit.ny * hit.depth;
    const vn = this.vx * hit.nx + this.vy * hit.ny;
    if (vn < 0) {
      this.vx -= (1 + restitution) * vn * hit.nx;
      this.vy -= (1 + restitution) * vn * hit.ny;
      this.vx *= 0.8; this.vy *= 0.8;
      this.angVel *= 0.5;
      this.impact(-vn);
    }
  }

  impact(force) {
    if (force < 60) return;
    const now = this.scene.time.now;
    if (force > 150) this.health = Math.max(0, this.health - (force - 120) * 0.045 / Math.sqrt(this.stats.mass));
    if (now - this.lastImpact > 250) {
      this.lastImpact = now;
      if (this.driver === 'player') {
        AudioManager.play(force > 260 ? 'crash' : 'bump');
        this.scene.cameras.main.shake(120, Math.min(0.012, force / 40000));
      }
      this.scene.events.emit('vehicle-impact', this, force);
    }
  }

  updateDamageFx() {
    if (this.health < 40 && !this.smoke) {
      this.smoke = this.scene.add.particles(0, 0, 'ui_smoke', {
        speed: { min: 6, max: 18 }, angle: { min: 250, max: 290 }, scale: { start: 0.5, end: 1.6 },
        alpha: { start: 0.5, end: 0 }, lifespan: 1400, frequency: 140, tint: 0x555555,
      });
    }
    if (this.smoke) this.smoke.setFrequency(this.health <= 0 ? 50 : this.health < 20 ? 80 : 160);
  }

  setSiren(on) {
    this.siren = on;
    if (!this.lights) return;
    if (this._sirenTimer) { this._sirenTimer.remove(); this._sirenTimer = null; }
    if (on) {
      let t = false;
      this._sirenTimer = this.scene.time.addEvent({ delay: 180, loop: true, callback: () => { t = !t; this.lights.setTint(t ? 0xff2a2a : 0x2a5aff); } });
    } else this.lights.setTint(0x777777);
  }

  // pontos de interação
  doorPoint() { // lado do motorista (esquerda)
    const fx = Math.cos(this.heading), fy = Math.sin(this.heading);
    return { x: this.x + fy * (this.halfW + 10), y: this.y - fx * (this.halfW + 10) };
  }
  trunkPoint() {
    const fx = Math.cos(this.heading), fy = Math.sin(this.heading);
    return { x: this.x - fx * (this.halfL + 10), y: this.y - fy * (this.halfL + 10) };
  }
  exitCandidates() {
    const fx = Math.cos(this.heading), fy = Math.sin(this.heading);
    const d = this.halfW + 12, b = this.halfL + 12;
    return [
      { x: this.x + fy * d, y: this.y - fx * d }, { x: this.x - fy * d, y: this.y + fx * d },
      { x: this.x - fx * b, y: this.y - fy * b }, { x: this.x + fx * b, y: this.y + fy * b },
    ];
  }

  serialize() {
    return { model: this.model, x: Math.round(this.x), y: Math.round(this.y), heading: this.heading, color: this.color, fuel: this.fuel, health: this.health, locked: this.locked, owner: this.owner, forsale: this.forsale, trunk: this.trunk.toJSON() };
  }

  destroy() {
    if (this._sirenTimer) this._sirenTimer.remove();
    if (this.smoke) this.smoke.destroy();
    this.container.destroy();
  }
}

// Colisão entre dois veículos (impulso com massas)
export function collideVehicles(a, b) {
  const hit = obbVsObb(a, b);
  if (!hit) return null;
  const ma = a.stats.mass * (a.ai && a.ai.kinematic ? 3 : 1), mb = b.stats.mass * (b.ai && b.ai.kinematic ? 3 : 1);
  const ta = mb / (ma + mb), tb = ma / (ma + mb);
  a.x += hit.nx * hit.depth * ta; a.y += hit.ny * hit.depth * ta;
  b.x -= hit.nx * hit.depth * tb; b.y -= hit.ny * hit.depth * tb;
  const rvx = a.vx - b.vx, rvy = a.vy - b.vy;
  const vn = rvx * hit.nx + rvy * hit.ny;
  if (vn < 0) {
    const j = -(1.3 * vn) / (1 / ma + 1 / mb);
    a.vx += (j / ma) * hit.nx; a.vy += (j / ma) * hit.ny;
    b.vx -= (j / mb) * hit.nx; b.vy -= (j / mb) * hit.ny;
    a.impact(-vn * 0.8); b.impact(-vn * 0.8);
  }
  return { hit, force: -vn };
}

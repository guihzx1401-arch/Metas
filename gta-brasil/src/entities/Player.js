// Jogador: movimento em 8 direções (Arcade Physics no espaço lógico), corrida com resistência,
// combate corpo a corpo, entrada/saída de veículos.
import { CharacterSprite } from './CharacterSprite.js';
import { Iso } from '../world/IsoMath.js';
import { PLAYER } from '../config/constants.js';
import { circleVsObb } from '../vehicles/VehiclePhysics.js';
import { AudioManager } from '../audio/AudioManager.js';

export class Player {
  constructor(scene, x, y, state) {
    this.scene = scene;
    this.state = state;
    this.zone = scene.add.zone(x, y, PLAYER.RADIUS * 2, PLAYER.RADIUS * 2);
    scene.physics.add.existing(this.zone);
    this.body = this.zone.body;
    this.body.setCircle(PLAYER.RADIUS);
    this.body.setCollideWorldBounds(true);
    this.sprite = new CharacterSprite(scene, state.player.appearance);
    this.dir = 2;
    this.vehicle = null;
    this.punchTimer = 0;
    this.punchHitDone = false;
    this.downTimer = 0;
    this.busy = null;      // ação demorada (ex.: forçar porta)
    this.lastStep = -1;
    this.invuln = 0;
    this.sync();
  }
  get x() { return this.vehicle ? this.vehicle.x : this.zone.x; }
  get y() { return this.vehicle ? this.vehicle.y : this.zone.y; }
  get onFoot() { return !this.vehicle; }
  get facing() { const a = this.dir * Math.PI / 4; return { x: Math.cos(a), y: Math.sin(a) }; }

  setPosition(x, y) { this.body.reset(x, y); this.sync(); }

  update(dt, input) {
    const st = this.state.player;
    if (this.vehicle) { this.driveUpdate(dt, input); return; }
    this.invuln = Math.max(0, this.invuln - dt);
    let pose = 'idle';
    let speedFactor = 1;
    if (this.downTimer > 0) {
      this.downTimer -= dt;
      this.body.setVelocity(0, 0);
      pose = 'down';
    } else if (this.punchTimer > 0) {
      this.punchTimer -= dt;
      this.body.setVelocity(0, 0);
      pose = 'punch';
      if (!this.punchHitDone && this.punchTimer < 0.22) { this.punchHitDone = true; this.scene.events.emit('player-punch', this); }
    } else {
      const m = input.move;
      const moving = Math.abs(m.x) > 0.1 || Math.abs(m.y) > 0.1;
      if (moving && this.busy) this.cancelBusy();
      if (moving) {
        const d = Iso.screenDirToLogic(m.x, m.y);
        const mag = Math.min(1, Math.hypot(m.x, m.y));
        const wantRun = input.running && st.stamina > 1;
        const speed = (wantRun ? PLAYER.RUN_SPEED : PLAYER.WALK_SPEED) * Math.max(0.35, mag);
        this.body.setVelocity(d.x * speed, d.y * speed);
        this.dir = Iso.dirIndex(Math.atan2(d.y, d.x));
        pose = wantRun ? 'run' : 'walk';
        speedFactor = Math.max(0.5, mag);
        if (wantRun) st.stamina = Math.max(0, st.stamina - PLAYER.STAMINA_DRAIN * dt);
      } else this.body.setVelocity(0, 0);
      if (!(pose === 'run')) st.stamina = Math.min(PLAYER.MAX_STAMINA, st.stamina + PLAYER.STAMINA_REGEN * dt * (pose === 'idle' ? 1.5 : 1));
      if (input.justPressed('action')) this.punch();
    }
    if (this.busy) {
      this.busy.t -= dt;
      if (this.busy.t <= 0) { const b = this.busy; this.busy = null; b.done(); }
    }
    this.sprite.update(dt, pose, this.dir, speedFactor);
    // passos
    const ph = this.sprite.stepPhase;
    if (ph >= 0 && (ph % 4 === 0) && ph !== this.lastStep) AudioManager.play('step');
    this.lastStep = ph;
  }

  // empurra o jogador para fora dos veículos; atropelamento causa dano e queda
  collideVehicles(vehicles) {
    if (this.vehicle) return;
    for (const v of vehicles) {
      if (Math.abs(v.x - this.zone.x) > 160 || Math.abs(v.y - this.zone.y) > 160) continue;
      const hit = circleVsObb(this.zone.x, this.zone.y, PLAYER.RADIUS + 1, v);
      if (!hit) continue;
      this.body.x += hit.nx * hit.depth; this.body.y += hit.ny * hit.depth;
      this.zone.x += hit.nx * hit.depth; this.zone.y += hit.ny * hit.depth;
      const sp = v.speed;
      if (sp > 110 && this.invuln <= 0) {
        this.damage(Math.min(60, sp * 0.06), 'atropelado');
        this.knockDown(1.6);
        this.body.setVelocity(v.vx * 0.5, v.vy * 0.5);
        v.vx *= 0.85; v.vy *= 0.85;
      }
    }
  }

  punch() {
    if (this.punchTimer > 0 || this.downTimer > 0) return;
    this.punchTimer = 0.38;
    this.punchHitDone = false;
    AudioManager.play('punch');
  }

  knockDown(t) { this.downTimer = t; this.invuln = t + 0.6; this.cancelBusy(); }

  damage(v, cause = '') {
    const st = this.state.player;
    st.health = Math.max(0, st.health - v);
    AudioManager.play('hurt');
    this.scene.cameras.main.flash(120, 120, 0, 0, false);
    if (st.health <= 0) this.scene.events.emit('player-died', cause);
  }

  startBusy(label, time, done) { this.busy = { label, t: time, total: time, done }; }
  cancelBusy() { if (this.busy) { this.busy = null; this.scene.events.emit('notify', 'Ação cancelada.'); } }

  enterVehicle(v) {
    this.vehicle = v;
    v.driver = 'player';
    v.locked = false;
    this.body.setVelocity(0, 0);
    this.body.enable = false;
    this.sprite.setVisible(false);
    AudioManager.play('car_door');
    if (!v.wrecked && v.fuel > 0) AudioManager.play('engine_start');
    this.engine = AudioManager.engine(v.model === 'truck' ? 'truck' : 'car');
  }

  exitVehicle(collision) {
    const v = this.vehicle;
    if (!v) return false;
    if (v.speed > 120) { this.scene.events.emit('notify', 'Reduza a velocidade para sair do veículo.'); return false; }
    const spot = v.exitCandidates().find((p) => collision.isFree(p.x, p.y, 7));
    if (!spot) { this.scene.events.emit('notify', 'Sem espaço para sair aqui.'); return false; }
    v.driver = null;
    v.control(0, 0, true);
    if (v.siren) v.setSiren(false);
    this.vehicle = null;
    this.body.enable = true;
    this.body.reset(spot.x, spot.y);
    this.sprite.setVisible(true);
    AudioManager.play('car_door');
    if (this.engine) { this.engine.stop(); this.engine = null; }
    this.sync();
    return true;
  }

  driveUpdate(dt, input) {
    const v = this.vehicle;
    const m = input.move;
    // W/S = acelerar/frear-ré ; A/D = esterçar (relativo ao carro)
    const throttle = -m.y;
    const steer = m.x;
    v.control(Math.max(-1, Math.min(1, throttle)), Math.max(-1, Math.min(1, steer)), input.handbrake);
    if (this.engine) {
      const r = Math.min(1, Math.abs(v.forwardSpeed) / v.stats.maxSpeed);
      this.engine.setRpm(v.fuel > 0 && !v.wrecked ? 0.12 + r * 0.85 + Math.abs(throttle) * 0.08 : 0);
      this.engine.setVolume(v.fuel > 0 && !v.wrecked ? 0.06 : 0);
    }
    if (input.justPressed('horn')) {
      if (v.model === 'police') v.setSiren(!v.siren);
      AudioManager.play('horn');
      this.scene.events.emit('horn', v);
    }
    this.state.player.stamina = Math.min(PLAYER.MAX_STAMINA, this.state.player.stamina + PLAYER.STAMINA_REGEN * dt);
  }

  sync() {
    if (this.vehicle) return;
    this.sprite.setLogicPosition(this.zone.x, this.zone.y);
  }

  destroy() {
    if (this.engine) this.engine.stop();
    this.sprite.destroy();
    this.zone.destroy();
  }
}

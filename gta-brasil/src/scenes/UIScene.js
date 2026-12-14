// HUD e camadas de interface sobre o jogo: status, dinheiro, relógio, minimapa, veículo, missão,
// prompts de interação, notificações, diálogos, confirmações, mensagens grandes e controles mobile.
import Phaser from 'phaser';
import { State } from '../systems/GameState.js';
import { Settings } from '../systems/Settings.js';
import { Minimap } from '../ui/Minimap.js';
import { MobileControls } from '../ui/MobileControls.js';
import { panel, text, bar, button, fmtMoney } from '../ui/widgets.js';
import { VEHICLE_STATS } from '../vehicles/VehicleCatalog.js';
import { KMH, COLORS, FONT } from '../config/constants.js';
import { AudioManager } from '../audio/AudioManager.js';

export class UIScene extends Phaser.Scene {
  constructor() { super('UI'); }

  create() {
    this.state = State.get();
    const world = this.scene.get('World');
    this.night = this.add.rectangle(0, 0, 10, 10, 0x0a1236, 0).setOrigin(0, 0);

    // ---- status ----
    this.statusPanel = panel(this, 12, 12, 250, 92);
    this.add.image(30, 34, 'ic_heart');
    this.add.image(30, 56, 'ic_bolt');
    this.hpBar = bar(this, 44, 34, 200, 12, 0xe0453a);
    this.stBar = bar(this, 44, 56, 200, 10, 0xf2c230);
    this.money = text(this, 24, 70, 'R$ 0', 20, '#7fe0a6', { fontStyle: 'bold' });
    this.clock = text(this, 248, 74, '08:00', 15, COLORS.muted).setOrigin(1, 0);
    this.zone = text(this, 0, 0, '', 26, '#f2f0ea', { fontStyle: 'bold' }).setOrigin(0.5).setAlpha(0).setStroke('#000000', 5);

    // ---- missão ----
    this.missionPanel = this.add.container(12, 112);
    this.missionBg = this.add.graphics();
    this.missionTitle = text(this, 12, 8, '', 13, '#f2c230', { fontStyle: 'bold' });
    this.missionText = text(this, 12, 28, '', 15, COLORS.text, { wordWrap: { width: 300 } });
    this.missionTimer = text(this, 312, 8, '', 14, '#ff8a7a', { fontStyle: 'bold' }).setOrigin(1, 0);
    this.missionPanel.add([this.missionBg, this.missionTitle, this.missionText, this.missionTimer]);
    this.missionPanel.setVisible(false);

    // ---- minimapa ----
    this.minimap = new Minimap(this, world.world);

    // ---- veículo ----
    this.vehPanel = this.add.container(0, 0);
    const vg = panel(this, 0, 0, 230, 104);
    this.speed = text(this, 16, 6, '0', 40, '#ffffff', { fontStyle: 'bold' });
    this.speedUnit = text(this, 16, 52, 'km/h', 13, COLORS.muted);
    this.vehName = text(this, 214, 10, '', 13, COLORS.muted).setOrigin(1, 0);
    const fi = this.add.image(108, 44, 'ic_fuel'), wi = this.add.image(108, 72, 'ic_wrench');
    this.fuelBar = bar(this, 122, 44, 96, 10, 0x3aa6b9);
    this.dmgBar = bar(this, 122, 72, 96, 10, 0x2fbf71);
    this.fuelLabel = text(this, 122, 84, '', 11, COLORS.muted);
    this.vehPanel.add([vg, this.speed, this.speedUnit, this.vehName, fi, wi, this.fuelBar.bg, this.fuelBar.fg, this.dmgBar.bg, this.dmgBar.fg, this.fuelLabel]);

    // ---- prompt de interação ----
    this.prompt = text(this, 0, 0, '', 16, '#ffffff', { backgroundColor: '#000000aa', padding: { x: 10, y: 6 } }).setOrigin(0.5);
    this.busyBar = bar(this, 0, 0, 220, 10, 0xf2c230);

    // ---- notificações ----
    this.toasts = [];
    this.big = this.add.container(0, 0).setAlpha(0);
    this.bigTitle = text(this, 0, 0, '', 44, '#f2c230', { fontStyle: 'bold' }).setOrigin(0.5).setStroke('#000000', 8);
    this.bigSub = text(this, 0, 48, '', 18, '#ffffff').setOrigin(0.5).setStroke('#000000', 5);
    this.big.add([this.bigTitle, this.bigSub]);

    // ---- diálogo ----
    this.dialogBox = this.add.container(0, 0).setVisible(false).setDepth(50);
    this.dialogBg = this.add.graphics();
    this.dialogName = text(this, 24, 14, '', 16, '#f2c230', { fontStyle: 'bold' });
    this.dialogText = text(this, 24, 40, '', 18, '#ffffff', { wordWrap: { width: 600 } });
    this.dialogHint = text(this, 0, 0, 'E / Espaço / toque para continuar', 12, COLORS.muted).setOrigin(1, 1);
    this.dialogBox.add([this.dialogBg, this.dialogName, this.dialogText, this.dialogHint]);
    this.dialogQueue = null;

    this.confirmBox = null;
    this.fps = text(this, 0, 0, '', 12, '#7fe0a6').setOrigin(1, 0);

    this.mobile = new MobileControls(this);
    this.mobile.setVisible(Settings.isTouch());

    // ---- eventos do jogo ----
    const ev = this.game.events;
    this.handlers = {
      notify: (t) => this.toast(t),
      zone: (z) => this.showZone(z),
      dialog: (lines, done) => this.startDialog(lines, done),
      confirm: (t, cb) => this.showConfirm(t, cb),
      'big-message': (a, b) => this.bigMessage(a, b),
      'mission-updated': (o) => this.setMission(o),
      'toggle-map': () => { this.mapBig = !this.mapBig; this.layout(); },
      'mission-start': (def) => this.bigMessage(def.title.toUpperCase(), def.type === 'trabalho' ? 'Trabalho iniciado' : 'Nova missão'),
      'mission-complete': (def, reward) => this.bigMessage('MISSÃO CONCLUÍDA', reward ? `+ ${fmtMoney(reward)}` : def.title),
      'mission-failed': (def, reason) => this.bigMessage('MISSÃO FALHOU', reason || def.title),
    };
    for (const [k, fn] of Object.entries(this.handlers)) ev.on(k, fn);
    this.events.once('shutdown', () => { for (const [k, fn] of Object.entries(this.handlers)) ev.off(k, fn); });
    this.offSettings = Settings.onChange((k) => { if (k === 'mobile') this.mobile.setVisible(Settings.isTouch()); });
    this.events.once('shutdown', () => this.offSettings());

    this.input.keyboard.on('keydown', (e) => {
      if (this.dialogQueue && ['KeyE', 'Space', 'Enter'].includes(e.code)) this.nextDialog();
      if (this.confirmBox && (e.code === 'Enter' || e.code === 'KeyY')) this.closeConfirm(true);
      if (this.confirmBox && (e.code === 'Escape' || e.code === 'KeyN')) this.closeConfirm(false);
    });
    this.input.on('pointerdown', () => { if (this.dialogQueue) this.nextDialog(); });

    this.scale.on('resize', () => this.layout());
    this.layout();
    const m = world.missions;
    if (m) this.setMission(m.objective());
  }

  activeGame() {
    if (this.scene.isActive('Interior') || this.scene.isPaused('Interior')) return this.scene.get('Interior');
    return this.scene.get('World');
  }

  layout() {
    const { width, height } = this.scale;
    this.night.setSize(width, height);
    // M: minimapa ampliado (raio maior, mesma escala = enxerga mais longe)
    const mr = this.mapBig ? Math.min(230, Math.floor(Math.min(width, height) / 2) - 30) : 84;
    this.minimap.setRadius(mr);
    this.minimap.setPosition(width - mr - 16, mr + 20);
    this.vehPanel.setPosition(width - 242, height - 116);
    this.prompt.setPosition(width / 2, height - 90);
    this.busyBar.bg.setPosition(width / 2 - 110, height - 60); this.busyBar.fg.setPosition(width / 2 - 109, height - 60);
    this.big.setPosition(width / 2, height * 0.3);
    this.zone.setPosition(width / 2, height - 150);
    this.fps.setPosition(width - 10, 210);
    const dw = Math.min(680, width - 40);
    this.dialogBox.setPosition((width - dw) / 2, height - 170);
    this.dialogBg.clear(); this.dialogBg.fillStyle(0x0d0f14, 0.92); this.dialogBg.fillRoundedRect(0, 0, dw, 130, 12);
    this.dialogBg.lineStyle(2, 0xf2c230, 0.7); this.dialogBg.strokeRoundedRect(0, 0, dw, 130, 12);
    this.dialogText.setWordWrapWidth(dw - 48);
    this.dialogHint.setPosition(dw - 14, 122);
    this.mobile.layout();
  }

  toast(t) {
    const { width } = this.scale;
    const tt = text(this, width / 2, 0, t, 15, '#ffffff', { backgroundColor: '#141821e6', padding: { x: 12, y: 7 }, align: 'center', wordWrap: { width: Math.min(560, width - 40) } }).setOrigin(0.5, 0);
    this.toasts.push(tt);
    if (this.toasts.length > 4) this.toasts.shift().destroy();
    this.time.delayedCall(3800, () => { this.tweens.add({ targets: tt, alpha: 0, duration: 300, onComplete: () => { tt.destroy(); this.toasts = this.toasts.filter((x) => x !== tt); } }); });
  }
  showZone(z) {
    this.zone.setText(z);
    this.tweens.killTweensOf(this.zone);
    this.zone.setAlpha(0);
    this.tweens.add({ targets: this.zone, alpha: 1, duration: 400, yoyo: true, hold: 2200 });
  }
  bigMessage(a, b) {
    this.bigTitle.setText(a); this.bigSub.setText(b || '');
    this.tweens.killTweensOf(this.big);
    this.big.setAlpha(0).setScale(0.9);
    this.tweens.add({ targets: this.big, alpha: 1, scale: 1, duration: 300, yoyo: true, hold: 2600 });
  }
  setMission(o) {
    this.mission = o;
    if (!o) { this.missionPanel.setVisible(false); return; }
    this.missionPanel.setVisible(true);
    this.missionTitle.setText(`${o.type === 'trabalho' ? 'TRABALHO' : 'MISSÃO'} · ${o.title}`.toUpperCase());
    this.missionText.setText(o.text);
    const h = 40 + this.missionText.height;
    this.missionBg.clear(); this.missionBg.fillStyle(0x141821, 0.85); this.missionBg.fillRoundedRect(0, 0, 324, h, 10);
    this.missionBg.fillStyle(0xf2c230, 1); this.missionBg.fillRect(0, 8, 3, h - 16);
  }

  startDialog(lines, done) {
    this.dialogQueue = [...lines];
    this.dialogDone = done;
    this.dialogBox.setVisible(true);
    this.nextDialog(true);
  }
  nextDialog(first = false) {
    if (!first) AudioManager.play('click');
    const l = this.dialogQueue.shift();
    if (!l) {
      this.dialogBox.setVisible(false);
      this.dialogQueue = null;
      const d = this.dialogDone; this.dialogDone = null;
      if (d) d();
      return;
    }
    this.dialogName.setText(l[0]);
    this.dialogText.setText(l[1]);
  }

  showConfirm(t, cb) {
    const { width, height } = this.scale;
    const c = this.add.container(width / 2, height / 2).setDepth(60);
    const bg = this.add.graphics();
    bg.fillStyle(0x0d0f14, 0.95); bg.fillRoundedRect(-230, -90, 460, 180, 12);
    bg.lineStyle(2, 0xf2c230, 0.8); bg.strokeRoundedRect(-230, -90, 460, 180, 12);
    const tt = text(this, 0, -40, t, 17, '#ffffff', { align: 'center', wordWrap: { width: 420 } }).setOrigin(0.5);
    const yes = button(this, -90, 50, 150, 42, 'Sim (Enter)', () => this.closeConfirm(true), { primary: true, size: 15 });
    const no = button(this, 90, 50, 150, 42, 'Não (Esc)', () => this.closeConfirm(false), { size: 15 });
    c.add([bg, tt, yes, no]);
    this.confirmBox = { c, cb };
  }
  closeConfirm(ok) {
    if (!this.confirmBox) return;
    const { c, cb } = this.confirmBox;
    this.confirmBox = null;
    c.destroy();
    cb(ok);
  }

  update(time, delta) {
    const st = State.get();
    if (!st) return;
    const g = this.activeGame();
    const p = st.player;
    this.hpBar.set(p.health / 100);
    this.hpBar.setColor(p.health < 25 ? (Math.floor(time / 300) % 2 ? 0xe0453a : 0x7a1f19) : 0xe0453a);
    this.stBar.set(p.stamina / 100);
    this.money.setText(fmtMoney(p.money));
    const hh = Math.floor(st.clock / 60), mm = Math.floor(st.clock % 60);
    this.clock.setText(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
    // noite
    const h = st.clock / 60;
    const dark = h < 5 ? 0.45 : h < 7 ? 0.45 * (7 - h) / 2 : h < 18 ? 0 : h < 20 ? 0.45 * (h - 18) / 2 : 0.45;
    this.night.setFillStyle(0x0a1236, dark);

    const inWorld = g && g.scene.key === 'World' && g.player;
    this.minimap.setVisible(!!inWorld);
    const pl = g && g.player;
    if (inWorld) {
      const heading = pl.vehicle ? pl.vehicle.heading : pl.dir * Math.PI / 4;
      this.minimap.update(pl.x, pl.y, heading, g.objectiveTarget);
    }
    // veículo
    const v = pl && pl.vehicle;
    this.vehPanel.setVisible(!!v);
    if (v) {
      this.speed.setText(String(Math.round(Math.abs(v.forwardSpeed) * KMH)));
      this.vehName.setText(VEHICLE_STATS[v.model].name);
      this.fuelBar.set(v.fuel / v.stats.fuelCap);
      this.fuelBar.setColor(v.fuel / v.stats.fuelCap < 0.15 ? 0xe0453a : 0x3aa6b9);
      this.fuelLabel.setText(`${v.fuel.toFixed(1)} L`);
      this.dmgBar.set(v.health / 100);
      this.dmgBar.setColor(v.health < 30 ? 0xe0453a : v.health < 60 ? 0xf2c230 : 0x2fbf71);
    }
    // missão (cronômetro)
    if (this.mission && g && g.missions) {
      const tm = g.missions.m.timer;
      this.missionTimer.setText(tm !== null && tm !== undefined && g.missions.m.active ? `${Math.floor(tm / 60)}:${String(Math.floor(tm % 60)).padStart(2, '0')}` : '');
    }
    // prompt
    const busy = pl && pl.busy;
    const cur = g && g.interactions && g.interactions.current;
    const showPrompt = !this.dialogQueue && !this.confirmBox && !g?.modal;
    if (busy) {
      this.prompt.setText(`${busy.label}...`).setVisible(true);
      this.busyBar.setVisible(true); this.busyBar.set(1 - busy.t / busy.total);
    } else {
      this.busyBar.setVisible(false);
      let label = cur && showPrompt ? `[E] ${cur.label()}` : '';
      if (inWorld && showPrompt && !cur && pl.onFoot) {
        const nv = g.nearestVehicle(pl.x, pl.y, 46);
        if (nv) label = nv.forsale ? '' : `[F] ${nv.driver === 'ai' ? 'Tomar o veículo' : nv.locked && nv.owner !== 'player' ? 'Forçar porta' : 'Entrar no veículo'}`;
      }
      if (inWorld && showPrompt && v && !cur) label = '[F] Sair do veículo';
      this.prompt.setText(label).setVisible(!!label);
    }
    // toasts empilhados
    let y = 14;
    for (const t of this.toasts) { t.y += (y - t.y) * 0.3; y += t.height + 6; }
    // mobile
    if (this.mobile.container.visible && pl) this.mobile.setContext({ canInteract: !!cur, canVehicle: inWorld && pl.onFoot && !!g.nearestVehicle(pl.x, pl.y, 46), inVehicle: !!v });
    this.fps.setVisible(Settings.get('showFps')).setText(`${Math.round(this.game.loop.actualFps)} FPS`);
  }
}

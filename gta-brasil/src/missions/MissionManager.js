// Controle de missões: estado salvo em GameState.missions; notifica a interface por eventos do jogo.
import { MISSIONS } from './missions.js';
import { AudioManager } from '../audio/AudioManager.js';

export class MissionManager {
  constructor(game, state) {
    this.game = game;
    this.state = state;
    this.m = state.missions;
    this.m.completed ||= [];
    this.m.unlocked ||= ['chegada'];
    this.handlers = {}; // ganchos registrados pela cena do mundo (ex.: giveCar)
    this.timer = this.m.timer ?? null;
  }
  get active() { return this.m.active ? MISSIONS[this.m.active] : null; }
  get stage() { const a = this.active; return a ? a.stages[this.m.stage] : null; }
  isUnlocked(id) { return this.m.unlocked.includes(id); }
  isDone(id) { return this.m.completed.includes(id); }
  emit() { this.game.events.emit('mission-updated', this.objective()); }
  objective() {
    const a = this.active, s = this.stage;
    if (!a || !s) return null;
    let text = s.text;
    for (const [k, v] of Object.entries(this.m.data || {})) text = text.replace(`{${k}}`, v?.label ?? v);
    return { title: a.title, type: a.type, text, target: s.target.dynamic ? this.m.data[s.target.dynamic] : s.target, radius: s.radius || 0, timer: this.m.timer ?? null };
  }
  start(id) {
    const def = MISSIONS[id];
    if (!def || this.m.active) return false;
    this.m.active = id; this.m.stage = 0; this.m.data = {}; this.m.timer = def.time ?? null;
    if (def.start && this.handlers[def.start]) this.handlers[def.start](this.m.data);
    AudioManager.play('notify');
    this.game.events.emit('mission-start', def);
    this.emit();
    return true;
  }
  fail(reason) {
    const def = this.active;
    if (!def) return;
    if (this.handlers.onFail) this.handlers.onFail(this.m.active);
    this.m.active = null; this.m.stage = 0; this.m.data = {}; this.m.timer = null;
    AudioManager.play('mission_fail');
    this.game.events.emit('mission-failed', def, reason);
    this.emit();
  }
  update(dt) {
    if (this.m.timer !== null && this.m.timer !== undefined && this.m.active) {
      this.m.timer -= dt;
      if (this.m.timer <= 0) this.fail('Tempo esgotado!');
    }
  }
  // Evento do jogo. Retorna diálogo a mostrar (se houver) para o estágio concluído.
  event(name, payload = {}) {
    const s = this.stage;
    if (!s || s.on !== name) return null;
    if (s.match) for (const [k, v] of Object.entries(s.match)) if (payload[k] !== v) return null;
    return this.advance();
  }
  advance() {
    const def = this.active, s = this.stage;
    const dialog = s.dialog || null;
    if (s.complete && this.handlers[s.complete]) this.handlers[s.complete](this.m.data);
    this.m.stage++;
    if (this.m.stage >= def.stages.length) this.finish();
    else { AudioManager.play('notify'); this.emit(); }
    return dialog;
  }
  finish() {
    const id = this.m.active, def = MISSIONS[id];
    let reward = def.reward || 0;
    if (def.complete && this.handlers[def.complete]) reward = this.handlers[def.complete](this.m.data, this.m.timer) ?? reward;
    if (!def.repeatable && !this.m.completed.includes(id)) this.m.completed.push(id);
    for (const u of def.unlocks || []) if (!this.m.unlocked.includes(u)) this.m.unlocked.push(u);
    this.m.active = null; this.m.stage = 0; this.m.data = {}; this.m.timer = null;
    if (reward) this.state.addMoney(reward);
    AudioManager.play('mission');
    this.game.events.emit('mission-complete', def, reward);
    this.emit();
  }
}

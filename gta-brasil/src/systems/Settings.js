// Configurações do jogador persistidas em localStorage.
const KEY = 'gta-brasil-settings';
const DEFAULTS = { master: 0.8, music: 0.45, sfx: 0.85, zoom: 2, mobile: 'auto', showFps: false };

export const Settings = {
  data: { ...DEFAULTS },
  load() {
    try { this.data = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { this.data = { ...DEFAULTS }; }
    return this.data;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* armazenamento indisponível */ } },
  get(k) { return this.data[k]; },
  set(k, v) { this.data[k] = v; this.save(); for (const fn of this._listeners) fn(k, v); },
  _listeners: new Set(),
  onChange(fn) { this._listeners.add(fn); return () => this._listeners.delete(fn); },
  isTouch() {
    const m = this.data.mobile;
    if (m === 'on') return true;
    if (m === 'off') return false;
    return typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  },
};

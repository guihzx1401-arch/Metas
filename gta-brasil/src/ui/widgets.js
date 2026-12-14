// Componentes de interface reutilizáveis (painéis, botões, barras).
import { FONT, COLORS } from '../config/constants.js';
import { AudioManager } from '../audio/AudioManager.js';

export function panel(scene, x, y, w, h, alpha = 0.88) {
  const g = scene.add.graphics();
  g.fillStyle(COLORS.panel, alpha); g.fillRoundedRect(x, y, w, h, 10);
  g.lineStyle(1, 0x2b3242, 1); g.strokeRoundedRect(x, y, w, h, 10);
  return g;
}

export function text(scene, x, y, str, size = 16, color = COLORS.text, opts = {}) {
  return scene.add.text(x, y, str, { fontFamily: FONT, fontSize: `${size}px`, color, ...opts }).setResolution(scene.sys.game.renderer.gl ? 2 : 1); // 2x nítido só no WebGL (no Canvas o texto sairia ampliado)
}

// Botão com hover/click; enabled=false o deixa acinzentado e sem ação.
export function button(scene, x, y, w, h, label, onClick, opts = {}) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const t = text(scene, 0, 0, label, opts.size || 18, opts.color || COLORS.text, { fontStyle: 'bold' }).setOrigin(0.5);
  const hit = scene.add.rectangle(0, 0, w, h, 0x000000, 0).setInteractive({ useHandCursor: true });
  let enabled = opts.enabled !== false;
  let hover = false;
  const draw = () => {
    g.clear();
    const base = opts.primary ? 0x1f7a4a : 0x222837;
    g.fillStyle(!enabled ? 0x1a1d25 : hover ? (opts.primary ? 0x2fbf71 : 0x313a4f) : base, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
    g.lineStyle(1, hover && enabled ? 0xf2c230 : 0x3a4357, 1); g.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
    t.setAlpha(enabled ? 1 : 0.4);
  };
  hit.on('pointerover', () => { hover = true; if (enabled) AudioManager.play('hover'); draw(); });
  hit.on('pointerout', () => { hover = false; draw(); });
  hit.on('pointerdown', () => { if (!enabled) return; AudioManager.play('click'); onClick(); });
  c.add([g, t, hit]);
  c.setEnabled = (v) => { enabled = v; draw(); };
  c.setLabel = (s) => t.setText(s);
  c.setHover = (v) => { hover = v; draw(); };
  c.press = () => { if (enabled) { AudioManager.play('click'); onClick(); } };
  c.isEnabled = () => enabled;
  draw();
  return c;
}

// Navegação por teclado (setas/W/S + Enter/Espaço) em uma lista de botões
export function keyboardMenu(scene, buttons, onBack) {
  let idx = buttons.findIndex((b) => b.isEnabled());
  const refresh = () => buttons.forEach((b, i) => b.setHover(i === idx));
  const move = (d) => {
    for (let k = 0; k < buttons.length; k++) { idx = (idx + d + buttons.length) % buttons.length; if (buttons[idx].isEnabled()) break; }
    AudioManager.play('hover'); refresh();
  };
  const kb = scene.input.keyboard;
  const handler = (e) => {
    if (['ArrowDown', 'KeyS'].includes(e.code)) move(1);
    else if (['ArrowUp', 'KeyW'].includes(e.code)) move(-1);
    else if (['Enter', 'Space'].includes(e.code)) buttons[idx]?.press();
    else if (e.code === 'Escape' && onBack) onBack();
  };
  kb.on('keydown', handler);
  scene.events.once('shutdown', () => kb.off('keydown', handler));
  scene.events.once('sleep', () => kb.off('keydown', handler));
  refresh();
  return { refresh };
}

// Navegação por teclado em listas que são redesenhadas (lojas, salvamentos): mantém a seleção
// entre redesenhos. Uso: const nav = listNav(scene); ...; nav.set(arrayDeBotoes)
export function listNav(scene) {
  let buttons = [], sel = 0, started = false;
  const highlight = () => buttons.forEach((b, i) => b.setHover(i === sel));
  const handler = (e) => {
    const n = buttons.length;
    if (!n) return;
    if (['ArrowDown', 'KeyS'].includes(e.code)) { sel = (sel + 1) % n; AudioManager.play('hover'); highlight(); }
    else if (['ArrowUp', 'KeyW'].includes(e.code)) { sel = (sel - 1 + n) % n; AudioManager.play('hover'); highlight(); }
    else if (['Enter', 'Space'].includes(e.code)) buttons[sel]?.press();
  };
  scene.input.keyboard.on('keydown', handler);
  scene.events.once('shutdown', () => scene.input.keyboard.off('keydown', handler));
  return {
    set(list, start) {
      buttons = list;
      if (start !== undefined && !started) { sel = start; started = true; }
      sel = Math.min(sel, Math.max(0, list.length - 1));
      highlight();
    },
  };
}

export function bar(scene, x, y, w, h, color) {
  const bg = scene.add.rectangle(x, y, w, h, 0x000000, 0.55).setOrigin(0, 0.5).setStrokeStyle(1, 0x2b3242);
  const fg = scene.add.rectangle(x + 1, y, w - 2, h - 2, color).setOrigin(0, 0.5);
  return { bg, fg, set(v) { fg.width = Math.max(0, (w - 2) * Math.min(1, v)); }, setColor(c) { fg.fillColor = c; }, setVisible(v) { bg.setVisible(v); fg.setVisible(v); } };
}

export const fmtMoney = (v) => 'R$ ' + Math.round(v).toLocaleString('pt-BR');

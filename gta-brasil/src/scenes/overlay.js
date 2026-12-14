// Utilidades para cenas sobrepostas (pausa, inventário, loja, salvar, configurações).
import { text } from '../ui/widgets.js';

export function overlayBase(scene, title, w = 520, h = 460) {
  const { width, height } = scene.scale;
  const W = Math.min(w, width - 20), H = Math.min(h, height - 20);
  const x = (width - W) / 2, y = (height - H) / 2;
  scene.add.rectangle(0, 0, width, height, 0x05070b, 0.72).setOrigin(0).setInteractive();
  const g = scene.add.graphics();
  g.fillStyle(0x141821, 0.97); g.fillRoundedRect(x, y, W, H, 14);
  g.lineStyle(2, 0xf2c230, 0.6); g.strokeRoundedRect(x, y, W, H, 14);
  text(scene, width / 2, y + 18, title, 24, '#f2c230', { fontStyle: 'bold' }).setOrigin(0.5, 0);
  return { x, y, w: W, h: H, cx: width / 2 };
}

export function closeOverlay(scene) {
  const from = scene.fromKey;
  scene.scene.stop();
  if (from && scene.scene.isPaused(from)) scene.scene.resume(from);
  if (scene.scene.isActive('UI')) scene.scene.bringToTop('UI');
}

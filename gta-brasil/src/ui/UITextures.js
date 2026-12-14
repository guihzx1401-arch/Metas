// Texturas simples de interface geradas em tempo de execução (ícones, marcadores, partículas).
export function createUITextures(scene) {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const tex = (key, w, h, draw) => { g.clear(); draw(g); g.generateTexture(key, w, h); };

  // seta de objetivo (pixel art)
  tex('ui_marker', 24, 30, (g) => {
    g.fillStyle(0x1d1406, 1); g.fillTriangle(1, 8, 23, 8, 12, 29);
    g.fillStyle(0xf2c230, 1); g.fillTriangle(4, 10, 20, 10, 12, 25);
    g.fillStyle(0x1d1406, 1); g.fillRect(6, 0, 12, 10);
    g.fillStyle(0xf2c230, 1); g.fillRect(8, 1, 8, 9);
  });
  // anel no chão (losango isométrico)
  tex('ui_ring', 64, 32, (g) => {
    g.lineStyle(3, 0xf2c230, 0.9); g.strokePoints([{ x: 32, y: 2 }, { x: 62, y: 16 }, { x: 32, y: 30 }, { x: 2, y: 16 }], true);
  });
  tex('ui_dot', 8, 8, (g) => { g.fillStyle(0xffffff, 1); g.fillCircle(4, 4, 4); });
  tex('ui_smoke', 16, 16, (g) => { g.fillStyle(0xffffff, 0.8); g.fillCircle(8, 8, 7); });
  tex('ui_spark', 4, 4, (g) => { g.fillStyle(0xffe6a0, 1); g.fillRect(0, 0, 4, 4); });
  // ícones do HUD
  tex('ic_heart', 16, 16, (g) => {
    g.fillStyle(0xe0453a, 1); g.fillCircle(5, 6, 4); g.fillCircle(11, 6, 4); g.fillTriangle(1, 7, 15, 7, 8, 15);
  });
  tex('ic_bolt', 16, 16, (g) => { g.fillStyle(0xf2c230, 1); g.fillTriangle(9, 0, 3, 9, 9, 9); g.fillTriangle(7, 7, 13, 7, 6, 16); });
  tex('ic_fuel', 16, 16, (g) => { g.fillStyle(0xd8d8d8, 1); g.fillRect(2, 2, 9, 13); g.fillStyle(0x222222, 1); g.fillRect(4, 4, 5, 4); g.fillStyle(0xd8d8d8, 1); g.fillRect(11, 5, 3, 2); g.fillRect(13, 5, 2, 8); });
  tex('ic_wrench', 16, 16, (g) => { g.fillStyle(0xb0b8c0, 1); g.fillCircle(11, 5, 4); g.fillStyle(0x000000, 0); g.fillRect(2, 9, 0, 0); g.lineStyle(3, 0xb0b8c0, 1); g.lineBetween(3, 13, 10, 6); g.fillStyle(0x1b1e26, 1); g.fillRect(10, 2, 3, 3); });
  tex('ic_player', 14, 14, (g) => { g.fillStyle(0xffffff, 1); g.fillTriangle(7, 0, 13, 13, 1, 13); g.fillStyle(0x2fbf71, 1); g.fillTriangle(7, 3, 11, 11, 3, 11); });
  // joystick e botões mobile
  tex('ui_joy_base', 140, 140, (g) => { g.fillStyle(0x000000, 0.25); g.fillCircle(70, 70, 68); g.lineStyle(3, 0xffffff, 0.35); g.strokeCircle(70, 70, 66); });
  tex('ui_joy_knob', 60, 60, (g) => { g.fillStyle(0xffffff, 0.45); g.fillCircle(30, 30, 28); g.lineStyle(2, 0xffffff, 0.8); g.strokeCircle(30, 30, 27); });
  tex('ui_btn', 76, 76, (g) => { g.fillStyle(0x000000, 0.35); g.fillCircle(38, 38, 36); g.lineStyle(3, 0xffffff, 0.5); g.strokeCircle(38, 38, 34); });
  g.destroy();
}

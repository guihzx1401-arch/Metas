import Phaser from 'phaser';

// Estado dos controles virtuais (mobile), compartilhado entre UIScene e cenas de jogo.
export const VirtualInput = {
  x: 0, y: 0, run: false, active: false,
  pressed: {}, held: {},
  press(a) { this.pressed[a] = true; },
  consume(a) { const v = !!this.pressed[a]; this.pressed[a] = false; return v; },
  reset() { this.x = 0; this.y = 0; this.pressed = {}; this.held = {}; },
};

const BINDINGS = {
  interact: ['E'],
  vehicle: ['F'],
  inventory: ['I'],
  action: ['SPACE'],
  pause: ['ESC', 'P'],
  horn: ['H'],
  map: ['M'],
};

// Lê teclado e controles virtuais em uma interface única.
export class InputController {
  constructor(scene) {
    this.scene = scene;
    const kb = scene.input.keyboard;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT,E,F,I,SPACE,ESC,P,H,M');
    kb.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
  }
  // direção na tela: x (-1 esquerda, +1 direita), y (-1 cima, +1 baixo)
  get move() {
    const k = this.keys;
    let x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (x === 0 && y === 0 && (Math.abs(VirtualInput.x) > 0.15 || Math.abs(VirtualInput.y) > 0.15)) { x = VirtualInput.x; y = VirtualInput.y; }
    return { x, y };
  }
  get running() { return this.keys.SHIFT.isDown || VirtualInput.run; }
  get handbrake() { return this.keys.SPACE.isDown || !!VirtualInput.held.action; }
  justPressed(action) {
    let hit = false;
    for (const k of BINDINGS[action] || []) if (Phaser.Input.Keyboard.JustDown(this.keys[k])) hit = true;
    if (VirtualInput.consume(action)) hit = true;
    return hit;
  }
}

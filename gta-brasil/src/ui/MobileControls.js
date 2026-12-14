// Controles de toque: joystick virtual (esquerda) e botões contextuais (direita).
import { VirtualInput } from '../systems/InputController.js';
import { FONT } from '../config/constants.js';

export class MobileControls {
  constructor(scene) {
    this.scene = scene;
    this.container = scene.add.container(0, 0).setDepth(100);
    this.base = scene.add.image(0, 0, 'ui_joy_base');
    this.knob = scene.add.image(0, 0, 'ui_joy_knob');
    this.container.add([this.base, this.knob]);
    this.buttons = {};
    const defs = [
      ['action', 'AÇÃO'], ['interact', 'E'], ['vehicle', 'F'], ['run', 'CORRER'], ['inventory', 'INV'], ['pause', 'II'], ['horn', 'BUZINA'],
    ];
    for (const [k, label] of defs) {
      const img = scene.add.image(0, 0, 'ui_btn').setInteractive();
      const t = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: label.length > 2 ? '12px' : '20px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5);
      const c = scene.add.container(0, 0, [img, t]);
      img.on('pointerdown', () => {
        if (k === 'run') { VirtualInput.run = !VirtualInput.run; img.setTint(VirtualInput.run ? 0x2fbf71 : 0xffffff); return; }
        VirtualInput.press(k); VirtualInput.held[k] = true; img.setTint(0xf2c230);
      });
      const up = () => { if (k !== 'run') { VirtualInput.held[k] = false; img.clearTint(); } };
      img.on('pointerup', up); img.on('pointerout', up);
      this.buttons[k] = c;
      this.container.add(c);
    }
    this.pointerId = null;
    scene.input.on('pointerdown', (p) => {
      if (!this.container.visible || this.pointerId !== null) return;
      if (p.x < scene.scale.width * 0.45 && p.y > scene.scale.height * 0.35) { this.pointerId = p.id; this.center = { x: this.base.x, y: this.base.y }; this.moveKnob(p); }
    });
    scene.input.on('pointermove', (p) => { if (p.id === this.pointerId) this.moveKnob(p); });
    const release = (p) => { if (p.id === this.pointerId) { this.pointerId = null; VirtualInput.x = 0; VirtualInput.y = 0; this.knob.setPosition(this.base.x, this.base.y); } };
    scene.input.on('pointerup', release);
    scene.input.on('pointerupoutside', release);
    this.layout();
  }
  moveKnob(p) {
    const dx = p.x - this.base.x, dy = p.y - this.base.y;
    const d = Math.hypot(dx, dy), r = 56;
    const k = d > r ? r / d : 1;
    this.knob.setPosition(this.base.x + dx * k, this.base.y + dy * k);
    VirtualInput.x = (dx * k) / r; VirtualInput.y = (dy * k) / r;
  }
  layout() {
    const { width, height } = this.scene.scale;
    this.base.setPosition(110, height - 120); this.knob.setPosition(110, height - 120);
    const B = this.buttons;
    B.action.setPosition(width - 80, height - 90);
    B.interact.setPosition(width - 170, height - 70);
    B.vehicle.setPosition(width - 90, height - 180);
    B.run.setPosition(width - 180, height - 160);
    B.horn.setPosition(width - 260, height - 70);
    B.inventory.setPosition(width - 140, 210);
    B.pause.setPosition(width - 60, 210);
  }
  // botões contextuais: mostra E/F apenas quando úteis
  setContext({ canInteract, canVehicle, inVehicle }) {
    this.buttons.interact.setAlpha(canInteract ? 1 : 0.35);
    this.buttons.vehicle.setAlpha(canVehicle || inVehicle ? 1 : 0.35);
    this.buttons.run.setVisible(!inVehicle);
    this.buttons.horn.setVisible(!!inVehicle);
    this.buttons.action.list[1].setText(inVehicle ? 'FREIO' : 'AÇÃO');
  }
  setVisible(v) { this.container.setVisible(v); if (!v) VirtualInput.reset(); }
}

// Visual em camadas de um personagem (base, pele, calça, camisa, cabelo), com animação em 8 direções.
import Phaser from 'phaser';
import { Iso } from '../world/IsoMath.js';

export const CHAR_LAYERS = ['base', 'skin', 'pants', 'shirt'];
const hex = (c) => (typeof c === 'number' ? c : parseInt(String(c).replace('#', ''), 16));

export class CharacterSprite {
  constructor(scene, appearance) {
    this.scene = scene;
    const meta = scene.cache.json.get('meta_characters');
    this.meta = meta;
    this.fpd = meta.framesPerDir;
    this.F = meta.frames;
    this.container = scene.add.container(0, 0);
    this.layers = {};
    const ox = meta.cell.ox / meta.cell.w, oy = meta.cell.oy / meta.cell.h;
    for (const l of CHAR_LAYERS) {
      const s = scene.add.sprite(0, 0, 'char_' + l, 0).setOrigin(ox, oy);
      this.layers[l] = s; this.container.add(s);
    }
    this.hair = scene.add.sprite(0, 0, 'char_hair_short', 0).setOrigin(ox, oy);
    this.container.add(this.hair);
    this.dir = 2;
    this.pose = 'idle';
    this.animTime = 0;
    this.frameOffset = 0;
    this.setAppearance(appearance);
  }
  setAppearance(a) {
    this.appearance = { ...a };
    this.layers.skin.setTint(hex(a.skin));
    this.layers.shirt.setTint(hex(a.shirt));
    this.layers.pants.setTint(hex(a.pants));
    if (a.hairStyle && a.hairStyle !== 'bald') {
      this.hair.setVisible(true);
      this.hair.setTexture('char_hair_' + a.hairStyle);
      this.hair.setTint(hex(a.hair));
    } else this.hair.setVisible(false);
    this._applyFrame();
  }
  setLogicPosition(lx, ly) {
    const p = Iso.toScreen(lx, ly);
    this.container.setPosition(p.x, p.y);
    this.container.setDepth(Iso.depth(lx, ly));
  }
  setVisible(v) { this.container.setVisible(v); }
  setAlpha(a) { this.container.setAlpha(a); }
  // pose: idle | walk | run | punch | gun | down
  update(dt, pose, dir, speedFactor = 1) {
    if (dir !== undefined && dir !== null) this.dir = dir;
    if (pose !== this.pose) { this.pose = pose; this.animTime = 0; }
    this.animTime += dt * speedFactor;
    const F = this.F;
    switch (pose) {
      case 'walk': this.frameOffset = F.walk + Math.floor(this.animTime * 10) % F.walkCount; break;
      case 'run': this.frameOffset = F.run + Math.floor(this.animTime * 12) % F.runCount; break;
      case 'punch': this.frameOffset = F.punch + Math.min(F.punchCount - 1, Math.floor(this.animTime * 12)); break;
      case 'gun': this.frameOffset = F.gun; break;
      case 'down': this.frameOffset = F.down; break;
      default: this.frameOffset = F.idle;
    }
    this._applyFrame();
  }
  // retorna true quando um passo toca o chão (para som de passos)
  get stepPhase() { return this.pose === 'walk' || this.pose === 'run' ? (this.frameOffset - (this.pose === 'walk' ? this.F.walk : this.F.run)) : -1; }
  _applyFrame() {
    const f = this.dir * this.fpd + this.frameOffset;
    for (const l of CHAR_LAYERS) this.layers[l].setFrame(f);
    if (this.hair.visible) this.hair.setFrame(f);
  }
  destroy() { this.container.destroy(); }
}

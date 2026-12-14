// NPC pedestre: segue o grafo de calçadas, entra em estabelecimentos, conversa, foge quando agredido.
import { CharacterSprite } from './CharacterSprite.js';
import { Iso } from '../world/IsoMath.js';
import { NPC_LINES } from '../data/characters.js';

const pickLine = (k) => NPC_LINES[k][Math.floor(Math.random() * NPC_LINES[k].length)];

export class Pedestrian {
  constructor(scene, x, y, appearance, opts = {}) {
    this.scene = scene;
    this.x = x; this.y = y;
    this.sprite = new CharacterSprite(scene, appearance);
    this.dir = Math.floor(Math.random() * 8);
    this.speed = 46 + Math.random() * 18;
    this.state = opts.state || 'walk'; // walk | inside | chat | down | flee | idle | talk
    this.node = null; this.prev = null; this.target = null;
    this.timer = 0;
    this.health = 100;
    this.role = opts.role || 'civil';
    this.name = opts.name || '';
    this.persistent = !!opts.persistent;
    this.bubble = null;
    this.radius = 5;
    this.sprite.setLogicPosition(x, y);
  }

  say(text, ms = 2200) {
    if (this.bubble) this.bubble.destroy();
    const s = Iso.toScreen(this.x, this.y);
    this.bubble = this.scene.add.text(s.x, s.y - 66, text, {
      fontFamily: 'Trebuchet MS, sans-serif', fontSize: '11px', color: '#1b1b1b', backgroundColor: '#f4f1e8', padding: { x: 4, y: 2 },
    }).setOrigin(0.5, 1).setDepth(1e7).setResolution(this.scene.sys.game.renderer.gl ? 2 : 1);
    this.bubbleUntil = this.scene.time.now + ms;
  }

  hit(fromX, fromY, kind = 'punch') {
    if (this.state === 'down' || this.state === 'inside') return false;
    this.health -= kind === 'car' ? 60 : 34;
    this.state = 'down';
    this.timer = kind === 'car' ? 4.5 : 2.2;
    this.fleeFrom = { x: fromX, y: fromY };
    this.say(pickLine(kind === 'car' ? 'hit_car' : 'hurt'));
    return true;
  }

  update(dt, sys) {
    const st = this.state;
    let pose = 'idle';
    if (st === 'walk') {
      if (!this.target) sys.chooseNext(this);
      if (this.target) {
        const dx = this.target.x - this.x, dy = this.target.y - this.y;
        const d = Math.hypot(dx, dy);
        const blocked = sys.isBlocked(this, dx / (d || 1), dy / (d || 1));
        if (d < 3) { this.x = this.target.x; this.y = this.target.y; sys.arrive(this); }
        else if (!blocked) {
          const step = Math.min(d, this.speed * dt);
          this.x += (dx / d) * step; this.y += (dy / d) * step;
          this.dir = Iso.dirIndex(Math.atan2(dy, dx));
          pose = 'walk';
        }
      }
    } else if (st === 'inside') {
      this.timer -= dt;
      if (this.timer <= 0) { this.state = 'walk'; this.sprite.setVisible(true); this.target = this.returnTo; }
    } else if (st === 'chat' || st === 'idle' || st === 'talk') {
      this.timer -= dt;
      if (st === 'chat' && this.timer <= 0) { this.timer = 3 + Math.random() * 5; if (Math.random() < 0.5) this.say(pickLine('chat'), 2000); }
    } else if (st === 'down') {
      pose = 'down';
      this.timer -= dt;
      if (this.timer <= 0) { this.state = this.health > 0 ? 'flee' : 'down'; this.timer = 6; if (this.health <= 0) this.timer = 9999; }
    } else if (st === 'flee') {
      this.timer -= dt;
      const dx = this.x - this.fleeFrom.x, dy = this.y - this.fleeFrom.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = this.x + (dx / d) * 120 * dt, ny = this.y + (dy / d) * 120 * dt;
      if (sys.scene.collision.isFree(nx, ny, 5)) { this.x = nx; this.y = ny; }
      else if (sys.scene.collision.isFree(nx, this.y, 5)) this.x = nx;
      else if (sys.scene.collision.isFree(this.x, ny, 5)) this.y = ny;
      this.dir = Iso.dirIndex(Math.atan2(dy, dx));
      pose = 'run';
      if (this.timer <= 0) { this.state = 'walk'; this.target = null; this.node = sys.nearestNode(this.x, this.y); this.target = this.node; }
    }
    this.sprite.update(dt, pose, this.dir);
    this.sprite.setLogicPosition(this.x, this.y);
    if (this.bubble) {
      const s = Iso.toScreen(this.x, this.y);
      this.bubble.setPosition(s.x, s.y - 66);
      if (this.scene.time.now > this.bubbleUntil) { this.bubble.destroy(); this.bubble = null; }
    }
  }

  destroy() {
    if (this.bubble) this.bubble.destroy();
    this.sprite.destroy();
  }
}

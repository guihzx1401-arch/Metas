// Gerencia pedestres ao redor do jogador: spawn/despawn por distância, rotas no grafo de calçadas,
// rotinas (entrar em lojas, conversar), reações a agressões e atropelamentos.
import { Pedestrian } from '../entities/Pedestrian.js';
import { SKIN_TONES, HAIR_COLORS, HAIR_STYLES, SHIRT_COLORS, PANTS_COLORS } from '../data/characters.js';

const rnd = (a) => a[Math.floor(Math.random() * a.length)];
export function randomAppearance() {
  return { skin: rnd(SKIN_TONES), hair: rnd(HAIR_COLORS), hairStyle: rnd(HAIR_STYLES), shirt: rnd(SHIRT_COLORS), pants: rnd(PANTS_COLORS) };
}

export class PedestrianSystem {
  constructor(scene, nodes, chatSpots, opts = {}) {
    this.scene = scene;
    this.nodes = new Map();
    for (const n of nodes) this.nodes.set(n.name, { ...n, links: (n.links || '').split(',').filter(Boolean) });
    this.nodeList = [...this.nodes.values()];
    this.chatSpots = chatSpots;
    this.peds = [];
    this.max = opts.max ?? 26;
    this.spawnTimer = 0;
  }
  nearestNode(x, y) {
    let best = null, bd = Infinity;
    for (const n of this.nodeList) { const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; best = n; } }
    return best;
  }
  chooseNext(p) {
    if (!p.node) { p.node = this.nearestNode(p.x, p.y); p.target = p.node; return; }
    let links = p.node.links.filter((l) => l !== p.prev?.name);
    if (!links.length) links = p.node.links;
    const next = this.nodes.get(rnd(links));
    p.prev = p.node; p.node = next; p.target = next;
  }
  arrive(p) {
    const n = p.target;
    if (n && n.door_x !== undefined && n === p.node && Math.random() < 0.3) {
      // vai até a porta e entra
      p.returnTo = n;
      p.target = { x: n.door_x * 32, y: n.door_y * 32, enter: true };
      p.node = n;
      return;
    }
    if (p.target && p.target.enter) {
      p.state = 'inside'; p.timer = 5 + Math.random() * 14; p.sprite.setVisible(false); p.target = null;
      return;
    }
    this.chooseNext(p);
  }
  // evita andar para cima de veículos/jogador (espera)
  isBlocked(p, dx, dy) {
    const pl = this.scene.player;
    if (pl && pl.onFoot) {
      const ax = pl.x - p.x, ay = pl.y - p.y;
      const ahead = ax * dx + ay * dy;
      if (ahead > 0 && ahead < 14 && Math.abs(-ax * dy + ay * dx) < 9) return true;
    }
    return false;
  }
  spawn(px, py) {
    const cands = this.nodeList.filter((n) => { const d = Math.hypot(n.x - px, n.y - py); return d > 520 && d < 1300; });
    if (!cands.length) return;
    const n = rnd(cands);
    const p = new Pedestrian(this.scene, n.x + (Math.random() - 0.5) * 10, n.y + (Math.random() - 0.5) * 10, randomAppearance());
    p.node = n; p.target = n;
    this.peds.push(p);
  }
  spawnChatters() {
    for (const s of this.chatSpots) {
      const a = new Pedestrian(this.scene, s.x - 9, s.y, randomAppearance(), { state: 'chat' });
      const b = new Pedestrian(this.scene, s.x + 9, s.y, randomAppearance(), { state: 'chat' });
      a.dir = 0; b.dir = 4; a.timer = Math.random() * 3; b.timer = 1 + Math.random() * 3; a.persistent = b.persistent = true;
      a.sprite.update(0, 'idle', 0); b.sprite.update(0, 'idle', 4);
      this.peds.push(a, b);
    }
  }
  add(p) { this.peds.push(p); return p; }
  update(dt, px, py) {
    this.spawnTimer -= dt;
    const civ = this.peds.filter((p) => !p.persistent).length;
    if (this.spawnTimer <= 0 && civ < this.max) { this.spawnTimer = 0.25; this.spawn(px, py); }
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const p = this.peds[i];
      const d = Math.hypot(p.x - px, p.y - py);
      if (!p.persistent && d > 1700) { p.destroy(); this.peds.splice(i, 1); continue; }
      const far = d > 1100;
      p.sprite.container.setVisible(!far && p.state !== 'inside');
      if (far && p.state !== 'walk') continue;
      p.update(dt, this);
    }
  }
  // NPCs atingidos por soco do jogador
  punchAt(x, y, fx, fy) {
    let hit = null;
    for (const p of this.peds) {
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d > 24 || d < 0.1) continue;
      if ((dx * fx + dy * fy) / d < 0.3) continue;
      if (p.hit(x, y, 'punch')) { hit = p; break; }
    }
    if (hit) this.panic(x, y, 160, hit);
    return hit;
  }
  panic(x, y, radius, except) {
    for (const p of this.peds) {
      if (p === except || p.state === 'down' || p.state === 'inside' || p.role === 'missao') continue;
      if (Math.hypot(p.x - x, p.y - y) < radius) { p.state = 'flee'; p.timer = 5; p.fleeFrom = { x, y }; if (Math.random() < 0.4) p.say('Socorro!'); }
    }
  }
  // atropelamentos
  checkVehicles(vehicles) {
    for (const v of vehicles) {
      const sp = v.speed;
      if (sp < 90) continue;
      for (const p of this.peds) {
        if (p.state === 'down' || p.state === 'inside') continue;
        if (Math.abs(p.x - v.x) > 90 || Math.abs(p.y - v.y) > 90) continue;
        const fx = Math.cos(v.heading), fy = Math.sin(v.heading);
        const dx = p.x - v.x, dy = p.y - v.y;
        const lf = dx * fx + dy * fy, lr = -dx * fy + dy * fx;
        if (Math.abs(lf) < v.halfL + 4 && Math.abs(lr) < v.halfW + 4) {
          p.hit(v.x, v.y, 'car');
          p.x += v.vx * 0.12; p.y += v.vy * 0.12;
          v.vx *= 0.9; v.vy *= 0.9;
          this.scene.events.emit('ped-hit-by-vehicle', p, v);
          this.panic(p.x, p.y, 200, p);
        }
      }
    }
  }
  destroy() { for (const p of this.peds) p.destroy(); this.peds = []; }
}

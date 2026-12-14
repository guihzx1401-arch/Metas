// Trânsito: veículos de IA seguindo faixas (mão direita), semáforos, curvas, distância de segurança.
// Os carros de IA são cinemáticos enquanto seguem a rota; após uma batida forte passam a ser
// físicos (param, buzinam) e o sistema os remove quando ficam longe do jogador.
import { Vehicle } from '../vehicles/Vehicle.js';
import { TRAFFIC_MODELS, TRAFFIC_COLORS } from '../vehicles/VehicleCatalog.js';
import { AudioManager } from '../audio/AudioManager.js';
import { TILE } from '../config/constants.js';

const LANE_OFFSET = 2 * TILE;
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

// Ciclo do semáforo: [eixo verde, duração]
const CYCLE = [['x', 'g', 9], ['x', 'y', 2.5], ['-', 'r', 1.5], ['y', 'g', 9], ['y', 'y', 2.5], ['-', 'r', 1.5]];
const CYCLE_LEN = CYCLE.reduce((s, c) => s + c[2], 0);

export class TrafficSystem {
  constructor(scene, nodes, signalProps, opts = {}) {
    this.scene = scene;
    this.max = opts.max ?? 14;
    this.nodes = new Map();
    for (const n of nodes) this.nodes.set(n.name, { ...n, links: (n.links || '').split(',').filter(Boolean) });
    this.signalProps = signalProps;      // Map signalId -> [props]
    this.signalOffset = new Map();
    let i = 0;
    for (const id of signalProps.keys()) this.signalOffset.set(id, (i++ * 5.3) % CYCLE_LEN);
    this.time = 0;
    this.cars = [];
    this.spawnTimer = 0;
    this.lanes = [];
    for (const a of this.nodes.values()) for (const l of a.links) this.lanes.push(this.makeLane(a, this.nodes.get(l)));
  }
  clearance(n) { return n.edge ? 0 : n.signal ? 5.6 * TILE : 4.3 * TILE; }
  makeLane(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len, rx = -uy, ry = ux;
    const ca = this.clearance(a), cb = this.clearance(b);
    const sx = a.x + ux * ca + rx * LANE_OFFSET, sy = a.y + uy * ca + ry * LANE_OFFSET;
    const ex = b.x - ux * cb + rx * LANE_OFFSET, ey = b.y - uy * cb + ry * LANE_OFFSET;
    return { from: a, to: b, sx, sy, ex, ey, ux, uy, len: Math.hypot(ex - sx, ey - sy), axis: Math.abs(ux) > Math.abs(uy) ? 'x' : 'y', highway: !!(a.edge || b.edge || a.name.startsWith('hwy') || b.name.startsWith('hwy')) };
  }
  laneFrom(a, b) { return this.lanes.find((l) => l.from === a && l.to === b); }

  signalState(id, axis) {
    const t = (this.time + this.signalOffset.get(id)) % CYCLE_LEN;
    let acc = 0;
    for (const [ax, st, dur] of CYCLE) { acc += dur; if (t < acc) return ax === axis ? st : 'r'; }
    return 'r';
  }
  updateSignalProps() {
    for (const [id, props] of this.signalProps) for (const p of props) {
      const st = this.signalState(id, p.props.axis);
      const f = `${p.name}_${st === 'r' ? 0 : st === 'y' ? 1 : 2}`;
      if (p.img.frame.name !== f) p.img.setFrame(f);
    }
  }

  // ----- spawn -----
  spawn(px, py) {
    const cands = this.lanes.filter((l) => {
      const mx = (l.sx + l.ex) / 2, my = (l.sy + l.ey) / 2;
      const d = Math.hypot(mx - px, my - py);
      return d > 700 && d < 1800 && l.len > 200;
    });
    if (!cands.length) return;
    const lane = rnd(cands);
    const s = 40 + Math.random() * (lane.len - 80);
    const x = lane.sx + lane.ux * s, y = lane.sy + lane.uy * s;
    if (this.allVehicles().some((v) => Math.hypot(v.x - x, v.y - y) < 160)) return;
    const model = rnd(TRAFFIC_MODELS);
    const car = new Vehicle(this.scene, { model, x, y, heading: Math.atan2(lane.uy, lane.ux), color: model === 'taxi' ? '#f2f2ee' : model === 'truck' ? rnd(['#d9a326', '#e8e6df', '#3a6aa0']) : rnd(TRAFFIC_COLORS), persistent: false, locked: false });
    car.driver = 'ai';
    car.ai = { kinematic: true, lane, s, path: null, pi: 0, speed: 160, waitTime: 0, honkCd: 0, ghost: 0, target: lane.highway ? 560 : 340 };
    this.cars.push(car);
    this.scene.vehicles.push(car);
  }
  allVehicles() { return this.scene.vehicles; }

  // Caminho de curva no cruzamento: bezier quadrática
  buildTurn(l1, l2) {
    const p0 = { x: l1.ex, y: l1.ey }, p2 = { x: l2.sx, y: l2.sy };
    let c;
    const cross = l1.ux * l2.uy - l1.uy * l2.ux;
    if (Math.abs(cross) < 0.1) c = { x: (p0.x + p2.x) / 2, y: (p0.y + p2.y) / 2 };
    else {
      // interseção das retas das faixas
      const t = ((p2.x - p0.x) * l2.uy - (p2.y - p0.y) * l2.ux) / cross;
      c = { x: p0.x + l1.ux * t, y: p0.y + l1.uy * t };
    }
    const pts = [];
    for (let i = 1; i <= 10; i++) {
      const t = i / 10, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, d = t * t;
      pts.push({ x: a * p0.x + b * c.x + d * p2.x, y: a * p0.y + b * c.y + d * p2.y });
    }
    return pts;
  }

  nextLane(lane) {
    const node = lane.to;
    let opts = node.links.filter((n) => n !== lane.from.name);
    if (!opts.length) opts = node.links;
    // preferir seguir em frente
    const straight = opts.find((n) => { const nn = this.nodes.get(n); const ux = nn.x - node.x, uy = nn.y - node.y; return (ux * lane.ux + uy * lane.uy) > 0.9 * Math.hypot(ux, uy); });
    const choice = straight && Math.random() < 0.55 ? straight : rnd(opts);
    return this.laneFrom(node, this.nodes.get(choice));
  }

  // distância livre à frente (obstáculos: veículos, jogador, pedestres)
  freeDistance(car) {
    const fx = Math.cos(car.heading), fy = Math.sin(car.heading);
    const look = 60 + car.ai.speed * 1.1;
    let best = Infinity;
    const consider = (ox, oy, r, isAiCar) => {
      const dx = ox - car.x, dy = oy - car.y;
      const ahead = dx * fx + dy * fy;
      if (ahead <= 0 || ahead > look + car.halfL) return;
      const lat = Math.abs(-dx * fy + dy * fx);
      if (lat > car.halfW + r + 8) return;
      if (isAiCar && car.ai.ghost > 0) return;
      best = Math.min(best, ahead - car.halfL - r);
    };
    for (const v of this.allVehicles()) if (v !== car && Math.abs(v.x - car.x) < 400 && Math.abs(v.y - car.y) < 400) consider(v.x, v.y, Math.min(v.halfL, v.halfW) + 6, !!(v.ai && v.ai.kinematic));
    const pl = this.scene.player;
    if (pl && pl.onFoot) consider(pl.x, pl.y, 8, false);
    const peds = this.scene.peds?.peds || [];
    for (const p of peds) if (p.state !== 'inside' && Math.abs(p.x - car.x) < 300 && Math.abs(p.y - car.y) < 300) consider(p.x, p.y, 7, false);
    return best;
  }

  updateCar(car, dt, px, py) {
    const ai = car.ai;
    ai.honkCd = Math.max(0, ai.honkCd - dt);
    ai.ghost = Math.max(0, ai.ghost - dt);
    let target = ai.target;
    // semáforo / fim da faixa
    if (!ai.path) {
      const remain = ai.lane.len - ai.s;
      const sig = ai.lane.to.signal;
      if (sig) {
        const st = this.signalState(sig, ai.lane.axis);
        if (st === 'r' || (st === 'y' && remain > 70)) target = Math.min(target, Math.sqrt(Math.max(0, 2 * 420 * (remain - 4))));
      } else if (remain < 90) target = Math.min(target, 200);
    } else target = Math.min(target, 230);
    const free = this.freeDistance(car);
    if (free < Infinity) target = Math.min(target, Math.sqrt(Math.max(0, 2 * 500 * (free - 14))));
    if (ai.speed < 5 && free < 60) {
      ai.waitTime += dt;
      const pl = this.scene.player;
      if (ai.waitTime > 2.5 && ai.honkCd <= 0 && pl && Math.hypot(pl.x - car.x, pl.y - car.y) < 500) { AudioManager.play('horn_far'); ai.honkCd = 4; }
      if (ai.waitTime > 5) { ai.ghost = 1.8; ai.waitTime = 0; } // desfaz impasses entre carros de IA
    } else ai.waitTime = 0;
    // aceleração suave
    const acc = target > ai.speed ? 220 : 650;
    ai.speed += Math.sign(target - ai.speed) * Math.min(Math.abs(target - ai.speed), acc * dt);
    let move = ai.speed * dt;
    // avança ao longo da faixa ou da curva
    let guard = 0;
    while (move > 0 && guard++ < 8) {
      if (!ai.path) {
        const remain = ai.lane.len - ai.s;
        if (move < remain) { ai.s += move; move = 0; car.x = ai.lane.sx + ai.lane.ux * ai.s; car.y = ai.lane.sy + ai.lane.uy * ai.s; car.heading = Math.atan2(ai.lane.uy, ai.lane.ux); }
        else {
          move -= remain;
          if (ai.lane.to.edge) { ai.remove = true; return; }
          const next = this.nextLane(ai.lane);
          if (!next) { ai.remove = true; return; }
          ai.path = this.buildTurn(ai.lane, next); ai.pi = 0; ai.next = next;
          ai.px = ai.lane.ex; ai.py = ai.lane.ey;
        }
      } else {
        const tgt = ai.path[ai.pi];
        const dx = tgt.x - ai.px, dy = tgt.y - ai.py, d = Math.hypot(dx, dy);
        if (move < d) { ai.px += (dx / d) * move; ai.py += (dy / d) * move; move = 0; car.heading = Math.atan2(dy, dx); }
        else { ai.px = tgt.x; ai.py = tgt.y; move -= d; ai.pi++; if (d > 0.01) car.heading = Math.atan2(dy, dx); }
        car.x = ai.px; car.y = ai.py;
        if (ai.pi >= ai.path.length) { ai.lane = ai.next; ai.s = 0; ai.path = null; }
      }
    }
    car.vx = Math.cos(car.heading) * ai.speed; car.vy = Math.sin(car.heading) * ai.speed;
  }

  // batida forte -> sai do modo cinemático
  onImpact(v, force) {
    if (!v.ai || !v.ai.kinematic || force < 140) return;
    v.ai.kinematic = false;
    v.ai.crashed = true;
    v.ai.crashTime = 0;
    v.control(0, 0, true);
    AudioManager.play('horn_far');
  }

  update(dt, px, py) {
    this.time += dt;
    this.updateSignalProps();
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.cars.length < this.max) { this.spawnTimer = 0.4; this.spawn(px, py); }
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const car = this.cars[i];
      const d = Math.hypot(car.x - px, car.y - py);
      if (car.driver === 'player') { this.cars.splice(i, 1); car.ai = null; car.persistent = false; continue; }
      if (car.ai && car.ai.kinematic) this.updateCar(car, dt, px, py);
      else if (car.ai) car.ai.crashTime += dt;
      const gone = car.ai?.remove || d > 2600 || (car.ai?.crashed && car.ai.crashTime > 20 && d > 900) || (!car.driver);
      if (gone && car.driver !== 'player') {
        if (!car.driver && d < 1200) { this.cars.splice(i, 1); continue; } // motorista saiu: vira veículo abandonado
        this.cars.splice(i, 1);
        this.scene.removeVehicle(car);
      }
    }
  }
}

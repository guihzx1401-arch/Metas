// Testes automatizados (node:test, sem dependências). Uso: npm test
// Cobrem a lógica pura (projeção isométrica, inventário, colisão SAT, missões, estado/salvamento)
// e a integridade dos dados (mapa Tiled x atlas de construções/objetos/veículos).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Iso } from '../src/world/IsoMath.js';
import { Inventory } from '../src/systems/Inventory.js';
import { ITEMS } from '../src/data/items.js';
import { obbVsRect, obbVsObb, circleVsObb } from '../src/vehicles/VehiclePhysics.js';
import { MissionManager } from '../src/missions/MissionManager.js';
import { MISSIONS } from '../src/missions/missions.js';
import { GameState } from '../src/systems/GameState.js';
import { SHOPS } from '../src/data/shops.js';
import { VEHICLE_STATS } from '../src/vehicles/VehicleCatalog.js';

const json = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

// ------------------------------------------------------------------ Iso
test('Iso: toScreen e toLogic são inversas', () => {
  for (const [x, y] of [[0, 0], [32, 0], [0, 32], [123.5, -40], [6400, 5504]]) {
    const s = Iso.toScreen(x, y);
    const l = Iso.toLogic(s.x, s.y);
    close(l.x, x); close(l.y, y);
  }
});
test('Iso: um tile lógico (32 px) vira meio losango 32x16 na tela', () => {
  assert.deepEqual(Iso.toScreen(32, 0), { x: 32, y: 16 });
  assert.deepEqual(Iso.toScreen(0, 32), { x: -32, y: 16 });
  assert.deepEqual(Iso.toScreen(0, 0, 10), { x: 0, y: -10 });
});
test('Iso: profundidade cresce para frente (para baixo na tela)', () => {
  assert.ok(Iso.depth(10, 10) > Iso.depth(5, 5));
});
test('Iso: dirIndex cobre as 8 direções', () => {
  for (let i = 0; i < 8; i++) assert.equal(Iso.dirIndex(i * Math.PI / 4), i);
  assert.equal(Iso.dirIndex(-Math.PI / 4), 7);
});
test('Iso: W (para cima na tela) move para -x,-y lógico', () => {
  const d = Iso.screenDirToLogic(0, -1);
  assert.ok(d.x < 0 && d.y < 0);
  close(Math.hypot(d.x, d.y), 1);
});

// ------------------------------------------------------------------ Inventário
test('Inventário: adicionar, empilhar, remover e respeitar peso', () => {
  const inv = new Inventory(2);
  assert.ok(inv.add('agua'));
  assert.ok(inv.add('agua'));
  assert.equal(inv.count('agua'), 2);
  close(inv.weight(), 2 * ITEMS.agua.weight);
  assert.ok(inv.add('agua', 2));               // 4 x 0.5 = 2 kg (limite exato)
  assert.equal(inv.add('agua'), false);         // passou do limite
  assert.ok(inv.remove('agua', 3));
  assert.equal(inv.count('agua'), 1);
  assert.equal(inv.remove('agua', 5), false);   // não tem tudo isso
  assert.deepEqual(inv.toJSON(), [{ id: 'agua', qty: 1 }]);
});
test('Itens: todo item vendido nas lojas existe no catálogo', () => {
  for (const [id, s] of Object.entries(SHOPS)) {
    if (s.kind === 'roupas') continue;
    for (const [item] of s.stock) assert.ok(ITEMS[item], `${id}: item ${item} inexistente`);
  }
});

// ------------------------------------------------------------------ Colisão
const car = (x, y, heading = 0) => ({ x, y, heading, halfL: 60, halfW: 26 });
test('SAT: carro contra parede', () => {
  assert.equal(obbVsRect(car(0, 0), { x: 100, y: -50, w: 40, h: 100 }), null);
  const hit = obbVsRect(car(0, 0), { x: 50, y: -50, w: 40, h: 100 });
  assert.ok(hit);
  close(hit.depth, 10, 1e-6);
  assert.ok(hit.nx < 0, 'empurra o carro para longe da parede');
});
test('SAT: carro girado 90° não colide onde colidiria reto', () => {
  assert.equal(obbVsRect(car(0, 0, Math.PI / 2), { x: 40, y: -50, w: 40, h: 100 }), null);
});
test('SAT: carro contra carro e pedestre contra carro', () => {
  assert.equal(obbVsObb(car(0, 0), car(200, 0)), null);
  assert.ok(obbVsObb(car(0, 0), car(100, 0)));
  assert.equal(circleVsObb(0, 50, 8, car(0, 0)), null);
  const p = circleVsObb(0, 30, 8, car(0, 0));
  assert.ok(p, 'pedestre encostado no carro');
});

// ------------------------------------------------------------------ Missões
function fakeGame() {
  const events = [];
  return { events: { emit: (...a) => events.push(a) }, log: events };
}
test('Missões: "chegada" percorre todos os estágios e paga a recompensa', () => {
  const st = new GameState();
  const g = fakeGame();
  const mm = new MissionManager(g, st);
  let gotCar = false;
  mm.handlers.giveCar = () => { gotCar = true; };
  assert.ok(mm.start('chegada'));
  assert.equal(mm.start('entregas'), false, 'só uma missão ativa por vez');
  assert.equal(mm.event('talk', { npc: 'outro' }), null, 'evento de outro NPC não conta');
  const dlg = mm.event('talk', { npc: 'tio_ze' });
  assert.ok(Array.isArray(dlg) && dlg.length > 0);
  assert.ok(gotCar);
  mm.event('enter_vehicle', { uid: 'carro_tio_ze' });
  mm.event('refuel');
  mm.event('buy', { shop: 'mercado' });
  const money = st.player.money;
  mm.event('talk', { npc: 'tio_ze' });
  assert.equal(mm.active, null);
  assert.ok(mm.isDone('chegada'));
  assert.ok(mm.isUnlocked('entregas'));
  assert.equal(st.player.money, money + MISSIONS.chegada.reward);
  assert.ok(g.log.some((e) => e[0] === 'mission-complete'));
});
test('Missões: trabalho com tempo falha quando o tempo acaba', () => {
  const st = new GameState();
  const mm = new MissionManager(fakeGame(), st);
  mm.handlers.pickDestination = (d) => { d.destino = { x: 10, y: 10, label: 'uma casa' }; };
  assert.ok(mm.start('entregas'));
  assert.match(mm.objective().text, /uma casa/);
  mm.update(MISSIONS.entregas.time + 1);
  assert.equal(mm.active, null);
  assert.equal(mm.isDone('entregas'), false);
});

// ------------------------------------------------------------------ Estado / salvamento
test('GameState: serializa e restaura (ida e volta pelo JSON)', () => {
  const st = new GameState();
  st.player.name = 'Teste';
  st.addMoney(1000);
  st.inventory.add('refrigerante');
  st.properties.push('casa_x');
  assert.equal(st.spend(999999), false);
  const copy = new GameState(JSON.parse(JSON.stringify(st.toJSON())));
  assert.equal(copy.player.name, 'Teste');
  assert.equal(copy.player.money, st.player.money);
  assert.equal(copy.inventory.count('refrigerante'), 1);
  assert.deepEqual(copy.properties, ['casa_x']);
});

// ------------------------------------------------------------------ Dados do mapa (Tiled)
test('Mapa Vale Sombrio: camadas, construções, objetos e veículos referenciam assets existentes', () => {
  const map = json('public/assets/maps/vale_sombrio.json');
  const blds = json('public/assets/buildings/buildings.json');
  const props = json('public/assets/props/props.json');
  const vehs = json('public/assets/vehicles/vehicles.json');
  assert.equal(map.orientation, 'isometric');
  const layers = Object.fromEntries(map.layers.map((l) => [l.name, l]));
  for (const n of ['chao', 'construcoes', 'objetos', 'veiculos', 'transito', 'pedestres', 'spawns', 'colisao']) assert.ok(layers[n], `camada ${n}`);
  const prop = (o, k) => o.properties?.find((p) => p.name === k)?.value;
  for (const o of layers.construcoes.objects) assert.ok(blds[prop(o, 'model')], `construção ${prop(o, 'model')}`);
  for (const o of layers.objetos.objects) assert.ok(props.frames[o.name] || props.frames[o.name + '_0'], `objeto ${o.name}`); // semáforos: _0.._2 = estados
  for (const o of layers.veiculos.objects) {
    const m = prop(o, 'model');
    assert.ok(vehs[m], `veículo ${m}`);
    assert.ok(VEHICLE_STATS[m], `atributos do veículo ${m}`);
  }
  assert.ok(layers.spawns.objects.some((o) => o.type === 'player_spawn' || o.class === 'player_spawn'), 'spawn do jogador');
  // grafo de trânsito: todo link aponta para um nó existente
  const names = new Set(layers.transito.objects.map((o) => o.name));
  for (const o of layers.transito.objects) {
    for (const l of String(prop(o, 'links') || '').split(',').filter(Boolean)) assert.ok(names.has(l), `nó ${o.name} -> ${l}`);
  }
});
test('Interiores: todos têm saída e casca existente', () => {
  const blds = json('public/assets/buildings/buildings.json');
  for (const k of ['interior_casa', 'interior_loja', 'interior_oficina', 'interior_servico']) {
    const map = json(`public/assets/maps/${k}.json`);
    const shell = map.properties.find((p) => p.name === 'shell').value;
    assert.ok(blds[shell], `${k}: casca ${shell}`);
    const spawns = map.layers.find((l) => l.name === 'spawns').objects;
    assert.ok(spawns.some((o) => (o.type || o.class) === 'exit'), `${k}: saída`);
  }
});

// Teste de fumaça no navegador (Playwright). Percorre o fluxo principal da V0.1:
// menu -> criar personagem -> mundo -> falar com Tio Zé -> entrar no carro -> dirigir ->
// abastecer -> entrar no mercado e comprar -> salvar -> recarregar a página -> continuar.
// Uso: npm run dev (em outro terminal) e depois: npm run test:e2e [url]
// Requer o pacote "playwright" com Chromium instalado (npx playwright install chromium).
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

const URL = process.argv[2] || 'http://localhost:5173/';

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const wait = (ms) => page.waitForTimeout(ms);
  const scenes = () => page.evaluate(() => window.__GAME__.scene.getScenes(true).map((s) => s.scene.key));
  const world = (fn, arg) => page.evaluate(([src, a]) => new Function('w', 'a', src)(window.__GAME__.scene.getScene('World'), a), [fn, arg]);
  const step = (name) => console.log('✔', name);

  await page.goto(URL); await wait(5000);
  assert.deepEqual(await scenes(), ['Menu']); step('menu');
  await page.keyboard.press('Enter'); await wait(1200);
  assert.deepEqual(await scenes(), ['CharacterSelect']); step('criação de personagem');
  await page.keyboard.press('Enter'); await wait(5000);
  assert.deepEqual(await scenes(), ['World', 'UI']); step('mundo carregado');

  const p0 = await world('return [w.player.x, w.player.y]');
  await page.keyboard.down('KeyD'); await wait(700); await page.keyboard.up('KeyD');
  const p1 = await world('return [w.player.x, w.player.y]');
  assert.ok(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 20); step('jogador anda');
  await page.keyboard.down('KeyA'); await wait(700); await page.keyboard.up('KeyA');

  await page.keyboard.press('KeyE'); await wait(400);
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Space'); await wait(200); }
  assert.equal(await world('return w.missions.m.stage'), 1); step('diálogo com Tio Zé');

  await world('const v = w.vehicleByUid("carro_tio_ze"); const d = v.doorPoint(); w.player.body.reset(d.x, d.y);');
  await wait(300); await page.keyboard.press('KeyF'); await wait(500);
  assert.equal(await world('return w.player.vehicle && w.player.vehicle.uid'), 'carro_tio_ze'); step('entrou no carro');
  await page.keyboard.down('KeyW'); await wait(1500); await page.keyboard.up('KeyW');
  assert.ok(await world('return Math.hypot(w.player.vehicle.vx, w.player.vehicle.vy)') > 100); step('carro acelera');
  await page.keyboard.down('Space'); await wait(1500); await page.keyboard.up('Space');

  await world('const v = w.player.vehicle; const p = w.world.props.find((pp) => pp.props.interact === "abastecer"); v.x = p.x + 40; v.y = p.y; v.vx = v.vy = 0;');
  await wait(400); await page.keyboard.press('KeyE'); await wait(600);
  assert.equal(await world('return w.missions.m.stage'), 3); step('abasteceu');

  await page.keyboard.press('KeyF'); await wait(400);
  await world('const b = w.buildings.find((x) => x.props.shop === "mercado"); const d = b.doorPoints()[0]; w.player.body.reset(d.x + d.ox * 10, d.y + d.oy * 10);');
  await wait(400); await page.keyboard.press('KeyE'); await wait(1500);
  assert.ok((await scenes()).includes('Interior')); step('entrou no mercado');
  await page.evaluate(() => { const s = window.__GAME__.scene.getScene('Interior'); const it = s.interactions.items[0]; s.player.body.reset(it.x, it.y + 10); });
  await wait(400); await page.keyboard.press('KeyE'); await wait(800);
  assert.ok((await scenes()).includes('Shop'));
  await page.keyboard.press('Enter'); await wait(600);
  assert.equal(await world('return w.missions.m.stage'), 4); step('comprou no mercado');
  await page.keyboard.press('Escape'); await wait(500);
  await page.evaluate(() => window.__GAME__.scene.getScene('Interior').leave()); await wait(1200);
  assert.ok((await scenes()).includes('World')); step('saiu do interior');

  await page.keyboard.press('Escape'); await wait(600);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await wait(800);
  await page.keyboard.press('Enter'); await wait(1200);
  const money = await world('return w.state.player.money');
  step('jogo salvo');
  await page.reload(); await wait(5000);
  await page.keyboard.press('Enter'); await wait(5000);
  assert.deepEqual(await scenes(), ['World', 'UI']);
  assert.equal(await world('return w.state.player.money'), money);
  assert.equal(await world('return w.missions.m.stage'), 4); step('continuar carrega o salvamento');

  assert.deepEqual(errors, [], 'sem erros no console');
  console.log('\nTodos os passos passaram.');
  await browser.close();
})().catch((e) => { console.error('✘', e.message); process.exit(1); });

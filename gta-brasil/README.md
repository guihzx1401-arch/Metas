# GTA BRASIL — Vale Sombrio (V0.1)

Jogo 2D de mundo aberto com identidade brasileira, em perspectiva isométrica 3/4 com pixel art
detalhada. Primeira cidade: **Vale Sombrio**. Feito com **Phaser 3 + JavaScript + Vite**, mapa no
formato **Tiled** (JSON, exportação padrão do Tiled), física **Arcade** para pessoas e física própria (SAT) para veículos,
salvamento em **IndexedDB**.

> Jogo original: personagens, carros, prédios, textos e sons foram criados para este projeto
> (gerados por código a partir de modelos voxel e síntese de áudio). Nada de zumbis/terror.

## Como rodar

```bash
cd gta-brasil
npm install
npm run dev        # abre em http://localhost:5173
npm run build      # versão de produção em dist/ (npm run preview para testar)
npm test           # testes automatizados (lógica + integridade do mapa)
npm run test:e2e   # teste no navegador (precisa do npm run dev rodando e do Playwright)
```

Os assets e o mapa já estão versionados em `public/assets`. Para regerá-los:

```bash
npm run assets     # tiles, personagens, veículos, objetos e construções (PNG + JSON)
npm run map        # mapa de Vale Sombrio + interiores (Tiled .json)
```

## Controles

| Ação | PC | Celular |
|---|---|---|
| Andar (8 direções) | WASD / setas | joystick virtual |
| Correr | Shift | botão Correr |
| Interagir (conversar, portas, lojas, bomba, porta-malas, comprar) | E | botão E |
| Entrar/sair do veículo | F | botão Carro |
| Soco (a pé) / freio de mão (dirigindo) | Espaço | botão Ação |
| Dirigir | W acelera, S freia/ré, A/D esterça | joystick |
| Buzina (sirene na viatura) | H | — |
| Mapa ampliado | M | — |
| Inventário | I | botão Inventário |
| Pausa | Esc / P | botão Pausa |

Os controles de toque aparecem automaticamente em telas sensíveis ao toque (ou ligue em
Configurações → Controles de toque).

## O que tem na V0.1

- **Menu inicial** com panorama da cidade, Continuar/Novo jogo/Carregar/Configurações/Controles.
- **Criação de personagem**: 4 estilos, nome, pele, 4 cortes de cabelo, cor do cabelo, camisa e calça
  (prévia girável em 8 direções).
- **Mundo** de 200×172 tiles (1 tile = 1 m): Centro, Jardim das Palmeiras, Vila Nova, Praça Central,
  Setor de Serviços (posto, oficina, hospital), Comunidade do Morro Azul, Bairro São José, delegacia,
  igreja, rodovia e fazenda com estradas de terra. 69 construções, ~490 objetos.
- **Jogador**: 8 direções, andar/correr com animação, vida, resistência (gasta correndo), soco,
  desmaio → hospital com taxa.
- **Veículos**: popular, sedã, SUV, caminhonete, táxi, viatura e caminhão (32 ângulos cada). Entrar/sair,
  aceleração, freio, ré, esterço, freio de mão com derrapagem, colisão com prédios/postes/carros,
  velocímetro em km/h, combustível (consome ao dirigir), dano com fumaça, porta-malas com inventário
  próprio, carros trancados (forçar porta), roubar carro do trânsito.
- **Economia**: dinheiro, mercado, lanchonete, padaria, farmácia (itens), loja de roupas (troca de roupa
  do personagem), posto (abastecer por litro), oficina (conserto e pintura), hospital (tratamento),
  concessionária (comprar carros) e compra de casas (barraco, casa, sobrado).
- **NPCs**: pedestres andando pelas calçadas e cruzamentos, entrando em lojas, grupos
  conversando, reação a socos e a batidas (fogem). Lojistas nos interiores.
- **Trânsito**: carros de IA seguindo um grafo de faixas com curvas suaves, semáforos (verde/amarelo/
  vermelho) nos cruzamentos do centro, distância do carro da frente, buzina e reação a batidas.
- **Missões**: principal "Chegando em Vale Sombrio" (5 etapas com diálogos do Tio Zé) e o trabalho
  repetível "Entregas da Lanchonete" (com tempo; paga mais quanto mais rápido).
- **Interiores**: casa (cama = dormir e salvar, geladeira), loja, oficina e serviço, com transição
  pela porta.
- **HUD**: vida, resistência, dinheiro, relógio (ciclo dia/noite), minimapa com objetivo, painel do
  veículo (velocidade, combustível, estado), missão atual, avisos e nomes de bairros.
- **Salvamento**: 3 espaços manuais + automático a cada 3 min (IndexedDB; cai para localStorage).
- **Áudio** sintetizado: motor (rotação acompanha a velocidade), buzina, sirene, passos, portas,
  batidas, socos, interface, ambiente urbano e música.
- **Configurações**: volumes, zoom da câmera, controles de toque, FPS.

## Arquitetura

```
src/
  main.js                 configuração do Phaser e lista de cenas
  config/constants.js     tamanhos, velocidades, camadas de profundidade, cores
  scenes/                 Boot, Preload, Menu, CharacterSelect, World, Interior, UI (HUD),
                          Pause, Inventory, Shop, SaveLoad, Settings (+ overlay.js)
  world/                  IsoMath (projeção), MapLoader (lê o Tiled), Building (prédios
                          fatiados com profundidade e transparência), CollisionWorld
  entities/               Player, Pedestrian, CharacterSprite (camadas tingíveis)
  vehicles/               Vehicle (direção e dano), VehiclePhysics (SAT), VehicleCatalog (atributos)
  systems/                GameState, SaveSystem, Inventory, InputController (teclado + toque),
                          InteractionSystem (tecla E), PedestrianSystem, TrafficSystem, Settings
  missions/               missions.js (dados) + MissionManager (estados, eventos, recompensas)
  ui/                     widgets, Minimap, MobileControls, UITextures
  audio/AudioManager.js   síntese Web Audio + troca opcional por arquivos
  data/                   itens, lojas/serviços, aparências e falas de NPC
tools/
  assetgen/               gerador de sprites: motor voxel próprio (lib/voxel.mjs) e modelos de
                          personagens, veículos, objetos e construções (models/*.mjs)
  mapgen/                 build-vale-sombrio.mjs: escreve o mapa Tiled da cidade e dos interiores
public/assets/            PNG/JSON gerados (tilesets, characters, vehicles, props, buildings, maps)
tests/                    run-tests.mjs (node:test) e e2e-smoke.cjs (Playwright)
```

### Projeção e profundidade

- Espaço **lógico** (física): 32 px por tile, eixos cartesianos. Coordenadas de objetos do Tiled
  isométrico já estão nesse espaço.
- Tela: `x = lx − ly`, `y = (lx + ly)/2 − altura` (`world/IsoMath.js`). Profundidade = `lx + ly`.
- Construções são fatiadas em tiras verticais de 16 px; cada tira recebe a profundidade da borda
  frontal da pegada naquele ponto, para que pessoas e carros passem corretamente atrás e na frente.
  Quando o jogador fica escondido atrás de um prédio, ele fica semitransparente.

### Mapa no Tiled

`public/assets/maps/vale_sombrio.json` abre no Tiled (mapa isométrico 64×32, tileset `ground`
embutido). Camadas:

| Camada | Conteúdo |
|---|---|
| `chao` | tiles de piso (asfalto, calçada, grama, terra...) |
| `zonas` | retângulos com nome de bairro (aparecem na tela ao entrar) |
| `construcoes` | retângulos com `model` (de `buildings.json`), `id`, `label`, `shop`/`service`, `interior`, `owner` |
| `objetos` | pontos com o nome do objeto (árvores, postes, bancos, semáforos...) e `interact` opcional |
| `veiculos` | pontos com `model`, `heading`, `color`, `locked`, `owner`, `forsale`, `id` |
| `transito` | nós da malha viária com `links` (nomes dos próximos nós) e `signal` |
| `pedestres` | nós das calçadas/faixas e portas de lojas |
| `spawns` | início do jogador, Tio Zé, respawn do hospital, grupos de conversa |
| `colisao` | retângulos extras de colisão |

O jogo lê exatamente o que está no arquivo; não existe mapa aleatório. Para mudar a cidade, edite no
Tiled e salve, ou altere `tools/mapgen/build-vale-sombrio.mjs` e rode `npm run map` (o script
sobrescreve o `.json`). Novos bairros/regiões entram como novos blocos no script ou novas áreas no
Tiled; objetos fora da tela são desativados (culling) para manter o desempenho.

### Assets

Os sprites são gerados por `tools/assetgen` a partir de modelos voxel (1 voxel = 1/16 de tile),
renderizados na mesma câmera isométrica com luz, sombra e contorno — por isso pessoas, carros e
prédios têm perspectiva idêntica. Personagens e carros usam camadas separadas (pele, cabelo,
camisa, calça / lataria, pintura, luzes) tingidas em tempo real, o que permite roupas e pinturas
personalizadas sem novos arquivos.

## Testes

- `npm test`: 15 testes de unidade (projeção isométrica, inventário, colisão SAT, missões,
  salvamento do estado) e de integridade (todo prédio/objeto/veículo do mapa existe nos atlas; grafo
  de trânsito consistente; interiores com saída).
- `npm run test:e2e`: percorre no navegador menu → personagem → andar → diálogo → carro → dirigir →
  abastecer → mercado → comprar → salvar → recarregar → continuar, falhando se houver erro no console.

## Roteiro (próximas etapas)

- Polícia e nível de procurado (viaturas perseguindo, prisão), armas de fogo e mira.
- Motos e bicicletas; garagem própria; personalização de rodas/película.
- Missões de táxi, corridas de rua, missões policiais e mais histórias.
- Mais regiões além de Vale Sombrio, carregadas por área.
- Empacotamento Android (Capacitor) usando os controles de toque já existentes.

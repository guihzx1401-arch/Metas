// Definições de missões. Cada estágio tem um objetivo, um alvo (para marcadores) e o evento que o conclui.
// Eventos emitidos pelo jogo: talk{npc}, enter_vehicle{uid}, refuel, buy{shop}, arrive (alvo com raio), job_start{job}
export const MISSIONS = {
  chegada: {
    title: 'Chegando em Vale Sombrio',
    type: 'principal',
    reward: 500,
    stages: [
      {
        text: 'Fale com o Tio Zé em frente à casa dele.',
        target: { npc: 'tio_ze' }, on: 'talk', match: { npc: 'tio_ze' },
        dialog: [
          ['Tio Zé', 'Olha só quem chegou! Que bom te ver aqui em Vale Sombrio.'],
          ['Tio Zé', 'A cidade é pequena, mas tem trabalho pra quem quer correr atrás.'],
          ['Tio Zé', 'Toma a chave do meu carrinho vermelho. Ele tá ali do lado da casa. Agora ele é seu.'],
          ['Tio Zé', 'Só que tá quase sem gasolina. Passa no Posto Vale, lá pro leste, perto do hospital.'],
        ],
        complete: 'giveCar',
      },
      { text: 'Entre no carro vermelho do Tio Zé (F).', target: { vehicle: 'carro_tio_ze' }, on: 'enter_vehicle', match: { uid: 'carro_tio_ze' } },
      { text: 'Abasteça o carro em uma bomba do Posto Vale (E perto da bomba).', target: { service: 'posto' }, on: 'refuel' },
      {
        text: 'Compre qualquer coisa no Mercado Vale, no Centro.', target: { shop: 'mercado' }, on: 'buy', match: { shop: 'mercado' },
      },
      {
        text: 'Volte e fale com o Tio Zé.', target: { npc: 'tio_ze' }, on: 'talk', match: { npc: 'tio_ze' },
        dialog: [
          ['Tio Zé', 'Já tá se virando sozinho, hein? Gostei!'],
          ['Tio Zé', 'O Bigode da lanchonete tá precisando de entregador. Paga bem por entrega rápida.'],
          ['Tio Zé', 'E pode dormir lá em casa quando quiser — a cama salva seu progresso.'],
        ],
      },
    ],
    unlocks: ['entregas'],
  },
  entregas: {
    title: 'Entregas da Lanchonete',
    type: 'trabalho',
    repeatable: true,
    time: 150,
    stages: [
      { text: 'Entregue o pedido em {destino}.', target: { dynamic: 'destino' }, on: 'arrive', radius: 34, dynamicTimer: true },
    ],
    start: 'pickDestination',
    complete: 'payDelivery',
  },
};

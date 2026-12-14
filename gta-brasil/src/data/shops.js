// Estoques e preços (R$) das lojas. kind: 'items' vende itens; 'roupas' altera aparência.
export const SHOPS = {
  mercado: { name: 'Mercado Vale', clerk: 'Dona Cida', kind: 'items', stock: [['agua', 3], ['refrigerante', 6], ['biscoito', 5], ['arroz_feijao', 18], ['curativo', 12], ['kit_reparo', 90]] },
  lanchonete: { name: 'Lanchonete do Bigode', clerk: 'Bigode', kind: 'items', stock: [['coxinha', 7], ['x_tudo', 22], ['acai', 16], ['refrigerante', 6]] },
  padaria: { name: 'Padaria Pão Quente', clerk: 'Seu Manoel', kind: 'items', stock: [['pao_queijo', 5], ['cafe', 4], ['coxinha', 7]] },
  farmacia: { name: 'Farmácia Popular', clerk: 'Dra. Lúcia', kind: 'items', stock: [['curativo', 12], ['kit_medico', 65], ['agua', 3]] },
  conveniencia: { name: 'Conveniência do Posto', clerk: 'Tiago', kind: 'items', stock: [['agua', 4], ['refrigerante', 7], ['biscoito', 6], ['galao', 70], ['kit_reparo', 95]] },
  roupas: {
    name: 'Modas Vale', clerk: 'Rose', kind: 'roupas',
    stock: [
      ['shirt', '#2e8b57', 'Camiseta verde', 45], ['shirt', '#f2c230', 'Camisa amarela', 45], ['shirt', '#1f4e9c', 'Camisa azul', 45],
      ['shirt', '#e8e6df', 'Camiseta branca', 35], ['shirt', '#b8262a', 'Camisa vermelha', 45], ['shirt', '#222226', 'Camiseta preta', 40],
      ['pants', '#2c3e66', 'Calça jeans', 80], ['pants', '#3b3b3f', 'Calça preta', 70], ['pants', '#c2b280', 'Bermuda cáqui', 55],
      ['pants', '#6b4a2a', 'Calça marrom', 70],
    ],
  },
};

export const SERVICES = {
  abastecer: { pricePerLiter: 6.2 },
  oficina: { repairPerPoint: 9, paintPrice: 400, paintColors: ['#b8262a', '#1f4e9c', '#2e8b57', '#f2c230', '#e8e6df', '#222226', '#c46a1a', '#6b1e22', '#7d8a96'] },
  hospital: { healPrice: 120 },
};

// Catálogo de itens. effect é aplicado pelo Inventory ao usar o item.
export const ITEMS = {
  agua: { name: 'Água mineral', type: 'consumivel', weight: 0.5, effect: { stamina: 35 }, desc: 'Recupera resistência.' },
  refrigerante: { name: 'Refrigerante', type: 'consumivel', weight: 0.4, effect: { stamina: 25, health: 3 }, desc: 'Gelado e doce.' },
  pao_queijo: { name: 'Pão de queijo', type: 'consumivel', weight: 0.2, effect: { health: 10, stamina: 10 }, desc: 'Quentinho da padaria.' },
  coxinha: { name: 'Coxinha', type: 'consumivel', weight: 0.2, effect: { health: 15 }, desc: 'Salgado clássico.' },
  x_tudo: { name: 'X-Tudo', type: 'consumivel', weight: 0.4, effect: { health: 35, stamina: 15 }, desc: 'Lanche completo.' },
  acai: { name: 'Açaí na tigela', type: 'consumivel', weight: 0.5, effect: { health: 20, stamina: 40 }, desc: 'Energia pura.' },
  arroz_feijao: { name: 'Marmita', type: 'consumivel', weight: 0.8, effect: { health: 45 }, desc: 'Arroz, feijão e bife.' },
  cafe: { name: 'Cafezinho', type: 'consumivel', weight: 0.1, effect: { stamina: 50 }, desc: 'Para acordar.' },
  biscoito: { name: 'Biscoito', type: 'consumivel', weight: 0.2, effect: { health: 6, stamina: 6 }, desc: 'Pacote de biscoito.' },
  curativo: { name: 'Curativo', type: 'consumivel', weight: 0.1, effect: { health: 25 }, desc: 'Primeiros socorros.' },
  kit_medico: { name: 'Kit médico', type: 'consumivel', weight: 1, effect: { health: 80 }, desc: 'Recupera muita vida.' },
  galao: { name: 'Galão de gasolina (10 L)', type: 'ferramenta', weight: 8, effect: { fuel: 10 }, desc: 'Use dentro ou perto de um veículo.' },
  kit_reparo: { name: 'Kit de reparo', type: 'ferramenta', weight: 3, effect: { repair: 30 }, desc: 'Conserta parte do veículo próximo.' },
  pedido: { name: 'Pedido de entrega', type: 'missao', weight: 1, desc: 'Entregue no endereço marcado.' },
  chave_tio: { name: 'Chave do carro do Tio Zé', type: 'missao', weight: 0.05, desc: 'Carro vermelho estacionado ao lado da casa.' },
};

export const MAX_CARRY_WEIGHT = 20;
export const TRUNK_CAPACITY = { popular: 30, sedan: 45, suv: 60, pickup: 120, police: 30, taxi: 30, truck: 400 };

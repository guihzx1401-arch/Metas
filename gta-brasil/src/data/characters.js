// Presets de personagem e paletas de customização.
export const SKIN_TONES = ['#f1c6a5', '#d9a07a', '#b97a52', '#8d5a3b', '#5e3a26'];
export const HAIR_COLORS = ['#1c140f', '#3b2416', '#6b4325', '#b07a3c', '#d8c08a', '#8a8a8a'];
export const HAIR_STYLES = ['short', 'long', 'cap', 'curly', 'bald'];
export const HAIR_STYLE_NAMES = { short: 'Curto', long: 'Longo', cap: 'Boné', curly: 'Cacheado', bald: 'Raspado' };
export const SHIRT_COLORS = ['#2e8b57', '#f2c230', '#1f4e9c', '#e8e6df', '#b8262a', '#222226', '#c46a1a', '#7b3fa0', '#3aa6b9'];
export const PANTS_COLORS = ['#2c3e66', '#3b3b3f', '#c2b280', '#6b4a2a', '#1d2a44', '#556b2f'];

export const PRESETS = [
  { name: 'Rafael', skin: '#b97a52', hairStyle: 'short', hair: '#1c140f', shirt: '#2e8b57', pants: '#2c3e66' },
  { name: 'Larissa', skin: '#d9a07a', hairStyle: 'long', hair: '#3b2416', shirt: '#f2c230', pants: '#1d2a44' },
  { name: 'Jefferson', skin: '#5e3a26', hairStyle: 'curly', hair: '#1c140f', shirt: '#b8262a', pants: '#3b3b3f' },
  { name: 'Bia', skin: '#f1c6a5', hairStyle: 'cap', hair: '#1f4e9c', shirt: '#e8e6df', pants: '#c2b280' },
];

// Nomes para NPCs
export const NPC_NAMES = ['Seu Jorge', 'Dona Maria', 'Carlinhos', 'Fernanda', 'Juninho', 'Tati', 'Marcão', 'Dona Neide', 'Paulinho', 'Kelly', 'Seu Antônio', 'Gabi'];
export const NPC_LINES = {
  idle: ['Bom dia!', 'Calor, hein?', 'E aí, beleza?', 'Opa!', 'Tá puxado hoje...', 'Vai chover mais tarde.'],
  chat: ['...e aí ele falou...', 'Sério?!', 'Hahaha', 'Nem me fala!', 'Viu o jogo ontem?', 'O preço do pão subiu de novo.'],
  hurt: ['Ai!', 'Socorro!', 'Tá maluco?!', 'Para com isso!'],
  hit_car: ['Olha por onde anda!', 'Barbeiro!', 'Ô motorista!'],
};

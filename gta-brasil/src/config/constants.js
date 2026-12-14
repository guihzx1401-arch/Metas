// Constantes globais do jogo.
export const GAME_TITLE = 'GTA BRASIL';
export const GAME_VERSION = '0.1.0';

// 1 tile = 32 px lógicos (espaço da física). Na tela: losango 64x32.
export const TILE = 32;
export const TILE_W = 64;
export const TILE_H = 32;

// Profundidades especiais (as demais usam a soma lx+ly em px lógicos)
export const DEPTH = {
  GROUND: -1e7,
  GROUND_DECAL: -9e6,
  SHADOW: -8e6,
  MARKER: 1e7,
  OVERLAY: 2e7,
};

export const PLAYER = {
  WALK_SPEED: 72,
  RUN_SPEED: 150,
  RADIUS: 5,
  MAX_HEALTH: 100,
  MAX_STAMINA: 100,
  STAMINA_DRAIN: 18,   // por segundo correndo
  STAMINA_REGEN: 12,
  START_MONEY: 350,
};

export const INTERACT_RADIUS = 30;
export const VEHICLE_ENTER_RADIUS = 46;

// px lógicos/s -> km/h (1 tile = 1 m)
export const KMH = 3.6 / TILE;

export const COLORS = {
  ui: 0x0d0f14,
  panel: 0x141821,
  accent: 0x2fbf71,      // verde
  accent2: 0xf2c230,     // amarelo
  danger: 0xe0453a,
  text: '#f2f0ea',
  muted: '#9aa0ab',
};

export const FONT = '"Trebuchet MS", "Segoe UI", Roboto, Arial, sans-serif';

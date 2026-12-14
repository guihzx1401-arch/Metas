// Atributos de jogabilidade por modelo (velocidades em px lógicos/s; 32 px = 1 m).
export const VEHICLE_STATS = {
  popular: { name: 'Popular', maxSpeed: 1050, accel: 300, brake: 900, reverse: 260, turnRate: 2.6, grip: 9, mass: 1.0, fuelCap: 45, consumption: 0.06, price: 21000 },
  sedan: { name: 'Sedã', maxSpeed: 1200, accel: 330, brake: 950, reverse: 260, turnRate: 2.3, grip: 9, mass: 1.25, fuelCap: 55, consumption: 0.07, price: 38000 },
  suv: { name: 'SUV', maxSpeed: 1150, accel: 340, brake: 900, reverse: 260, turnRate: 2.1, grip: 8, mass: 1.6, fuelCap: 65, consumption: 0.09, price: 72000 },
  pickup: { name: 'Caminhonete', maxSpeed: 1100, accel: 320, brake: 850, reverse: 240, turnRate: 2.0, grip: 7.5, mass: 1.8, fuelCap: 75, consumption: 0.1, price: 64000 },
  police: { name: 'Viatura', maxSpeed: 1350, accel: 380, brake: 1000, reverse: 280, turnRate: 2.4, grip: 9.5, mass: 1.3, fuelCap: 60, consumption: 0.08, price: 0 },
  taxi: { name: 'Táxi', maxSpeed: 1050, accel: 300, brake: 900, reverse: 260, turnRate: 2.6, grip: 9, mass: 1.0, fuelCap: 45, consumption: 0.06, price: 0 },
  truck: { name: 'Caminhão', maxSpeed: 780, accel: 160, brake: 600, reverse: 160, turnRate: 1.3, grip: 6, mass: 4.0, fuelCap: 200, consumption: 0.2, price: 0 },
};

export const TRAFFIC_MODELS = ['popular', 'popular', 'popular', 'sedan', 'sedan', 'suv', 'pickup', 'taxi', 'truck'];
export const TRAFFIC_COLORS = ['#b8262a', '#1f4e9c', '#e8e6df', '#222226', '#7d8a96', '#c8c8c4', '#2e5d3a', '#6b1e22', '#c46a1a', '#3a3f48', '#d8cfa8'];

// Starfall Prospector — tuning, layout and fiction in one place.
// Every number the world and the renderer share lives here, so a balance
// change is one edit and the dossier's outline reads as a design doc.
export const STEP = 1 / 60;
export const WORLD = 6400;
export const VIEW_W = 1280;
export const VIEW_H = 800;

// The ship: a light survey skiff. Thrust is strong enough to escape a
// planet's pull, weak enough that a slingshot still feels earned.
export const SHIP = {
  radius: 14,
  turn: 3.4,
  thrust: 260,
  retro: 150,
  maxSpeed: 520,
  fuelMax: 100,
  fuelBurn: 5.5,
  scanCost: 2,
  shotCost: 0.4,
  hullMax: 100,
};

// Gravity: star and planets pull with inverse-square falloff, capped so a
// close pass slingshots instead of swallowing the ship.
export const GRAVITY = {
  starMass: 260000,
  planetMass: 52000,
  maxPull: 420,
  heatRadius: 520,
  heatDamage: 12,
};

export const SCAN = { radius: 950, cooldown: 4, ringSpeed: 620 };
export const LASER = { range: 520, cooldown: 0.22, damage: 1 };
export const DRONE = { radius: 12, hp: 2, speed: 120, fireRange: 560, boltSpeed: 260, boltDamage: 6 };

// The system: one star, five planets, a home station and six sites worth
// finding. Positions are seeded, so the same seed always builds the same sky.
export const PLANETS = [
  { name: 'Ember', color: '#e07840', band: '#f2a35e', radius: 96, orbit: 760, speed: 0.055, angle: 0.6 },
  { name: 'Vireo', color: '#4fae7d', band: '#8fd0a8', radius: 118, orbit: 1180, speed: 0.038, angle: 2.4 },
  { name: 'Kestrel', color: '#7d8fd4', band: '#aab6ea', radius: 84, orbit: 1620, speed: 0.028, angle: 4.2 },
  { name: 'Morrow', color: '#c9a35a', band: '#e8cf8f', radius: 142, orbit: 2140, speed: 0.02, angle: 5.5 },
  { name: 'Halcyon', color: '#5fb8c9', band: '#9adbe8', radius: 168, orbit: 2720, speed: 0.014, angle: 1.2 },
];

export const SITES = [
  { name: 'Derelict Freighter', kind: 'wreck', bonus: { ore: 12, data: 0 } },
  { name: 'Alien Monolith', kind: 'monolith', bonus: { ore: 0, data: 3 } },
  { name: 'Lost Probe', kind: 'probe', bonus: { ore: 0, data: 2 } },
  { name: 'Comet Asha', kind: 'comet', bonus: { ore: 18, data: 0 } },
  { name: 'Ancient Beacon', kind: 'beacon', bonus: { ore: 0, data: 4 } },
  { name: 'Storm of Halcyon', kind: 'storm', bonus: { ore: 8, data: 2 } },
];

export const MISSIONS = [
  { id: 'survey', text: 'Survey 2 planets — fly close and slow', need: 2 },
  { id: 'ore', text: 'Collect 30 ore — mine the belt asteroids', need: 30 },
  { id: 'probe', text: 'Find the Lost Probe — scan the dark', need: 1 },
  { id: 'scan', text: 'Scan 3 sites — ping the unknown', need: 3 },
  { id: 'chart', text: 'Chart the outer belt — fly beyond 2,600 from the star', need: 1 },
];

export const SCORE = { survey: 150, discovery: 200, ore: 5, data: 50, mission: 300, drone: 80 };
export const TITLE_HOLD = 6;
export const BEST_KEY = 'starfall-best';

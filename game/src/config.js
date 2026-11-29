// Gravitas Yard — shared tuning: arena size, gravity presets, materials and tools.

export const ARENA = { width: 1280, height: 720, groundY: 660, wall: 14 };

export const GRAVITIES = [
  { name: 'Moon', g: 260 },
  { name: 'Earth', g: 980 },
  { name: 'Jupiter', g: 2479 },
  { name: 'Zero-G', g: 0 },
];

export const MATERIALS = {
  wood: { density: 1.0, friction: 0.55, restitution: 0.18, fill: '#c98d4b', edge: '#8a5a28', label: 'wood' },
  steel: { density: 3.2, friction: 0.35, restitution: 0.32, fill: '#9fb4c8', edge: '#5d7186', label: 'steel' },
  rubber: { density: 0.7, friction: 0.75, restitution: 0.82, fill: '#e4572e', edge: '#9c3517', label: 'rubber' },
  stone: { density: 2.4, friction: 0.7, restitution: 0.08, fill: '#8d8d99', edge: '#565660', label: 'stone' },
};

export const TOOLS = [
  { id: 'grab', name: 'Grab', hint: 'drag a part, release to throw' },
  { id: 'ball', name: 'Ball', hint: 'click to drop a rubber ball' },
  { id: 'crate', name: 'Crate', hint: 'click to place a wooden crate' },
  { id: 'plank', name: 'Plank', hint: 'click to lay a long plank' },
  { id: 'wall', name: 'Wall', hint: 'click to raise a stone wall block' },
  { id: 'rope', name: 'Rope', hint: 'click two parts to tie them' },
  { id: 'bomb', name: 'Bomb', hint: 'click to plant a bomb, it pops in 1.2 s' },
  { id: 'erase', name: 'Erase', hint: 'click a part to remove it' },
];

export const PRESETS = ['Tower', 'Pyramid', 'Bridge', 'Catapult', 'Wrecking ball'];

export const STEP = 1 / 120; // fixed physics step, seconds
export const MAX_BODIES = 260;

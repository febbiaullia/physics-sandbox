// Gravitas Yard screenshot scenes: deterministic staged builds used when the
// page is opened with ?shot=<name>. Each scene steps the real simulation a
// fixed number of frames, then freezes so a capture shows the game mid-action.

import { STEP } from './config.js';
import { makeCircle } from './physics.js';
import {
  buildPreset, setGravity, spawnBall, spawnBomb, spawnCrate, spawnPlank, tickWorld,
} from './world.js';

function run(world, seconds) {
  const events = [];
  const frames = Math.round(seconds / STEP);
  for (let i = 0; i < frames; i++) tickWorld(world, STEP, events);
  return events;
}

export function stageShot(world, name) {
  if (name === 'collapse') {
    buildPreset(world, 'Tower');
    run(world, 1.1); // steel ball is mid-flight into the tower
  } else if (name === 'build') {
    buildPreset(world, 'Bridge');
    run(world, 0.9);
    spawnCrate(world, 420, 300);
    spawnCrate(world, 470, 300);
    run(world, 0.5);
  } else if (name === 'flight') {
    buildPreset(world, 'Wrecking ball');
    run(world, 1.35); // wrecking ball has swung through the stack
    const shot = makeCircle(300, 260, 18, 'stone');
    shot.vx = 520; shot.vy = -180;
    world.bodies.push(shot);
    run(world, 0.45);
  } else if (name === 'chaos') {
    buildPreset(world, 'Pyramid');
    spawnPlank(world, 640, 330, 0.3);
    spawnBall(world, 500, 200);
    spawnBall(world, 780, 180);
    const bomb = spawnBomb(world, 640, 560);
    bomb.bombAt = world.time + 0.35;
    run(world, 0.85); // just after the blast, crates airborne
    setGravity(world, 0); // Moon gravity keeps the debris floating for the shot
  }
  return world;
}

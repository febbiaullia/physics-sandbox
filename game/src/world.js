// Gravitas Yard world: body list, spawn helpers, preset builds, bomb timers,
// particles, and the small "yard goals" that give free play a target.

import { ARENA, GRAVITIES, MAX_BODIES } from './config.js';
import { explode, makeBox, makeCircle, makeStaticBox, stepWorld, wake } from './physics.js';

export function createWorld() {
  return {
    bodies: [],
    ropes: [],
    particles: [],
    gravityIndex: 1,
    gravity: GRAVITIES[1].g,
    bounds: ARENA,
    time: 0,
    goal: 'Stack a tower 8 crates high, then knock it down',
    goalDone: false,
    peakTower: 0,
  };
}

export function setGravity(world, index) {
  world.gravityIndex = index;
  world.gravity = GRAVITIES[index].g;
  for (const b of world.bodies) wake(b);
}

function add(world, body) {
  if (world.bodies.length >= MAX_BODIES) {
    const victim = world.bodies.findIndex((b) => !b.isStatic);
    if (victim >= 0) removeBody(world, world.bodies[victim]);
  }
  world.bodies.push(body);
  return body;
}

export function spawnBall(world, x, y) {
  return add(world, makeCircle(x, y, 16 + Math.random() * 10, 'rubber'));
}

export function spawnCrate(world, x, y, size = 44) {
  return add(world, makeBox(x, y, size, size, 'wood'));
}

export function spawnPlank(world, x, y, angle = 0) {
  return add(world, makeBox(x, y, 170, 16, 'wood', angle));
}

export function spawnWall(world, x, y) {
  return add(world, makeBox(x, y, 34, 96, 'stone'));
}

export function spawnBomb(world, x, y) {
  const b = add(world, makeCircle(x, y, 15, 'steel'));
  b.bombAt = world.time + 1.2;
  return b;
}

export function tieRope(world, a, b) {
  if (a === b) return null;
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const rope = { a, b, length: Math.max(24, length) };
  world.ropes.push(rope);
  return rope;
}

export function removeBody(world, body) {
  world.bodies = world.bodies.filter((b) => b !== body);
  world.ropes = world.ropes.filter((r) => r.a !== body && r.b !== body);
}

export function clearWorld(world) {
  world.bodies = [];
  world.ropes = [];
  world.particles = [];
  world.goalDone = false;
  world.peakTower = 0;
}

// Five ready-made builds so the yard is never empty.
export function buildPreset(world, name) {
  clearWorld(world);
  const gy = ARENA.groundY;
  if (name === 'Tower') {
    for (let i = 0; i < 8; i++) spawnCrate(world, 420, gy - 22 - i * 45);
    spawnCrate(world, 468, gy - 22);
    spawnCrate(world, 468, gy - 67);
    spawnPlank(world, 445, gy - 8 * 45 - 30);
    const ball = makeCircle(760, gy - 300, 26, 'steel');
    ball.vx = -420;
    add(world, ball);
  } else if (name === 'Pyramid') {
    for (let row = 0; row < 5; row++) {
      for (let i = 0; i < 5 - row; i++) spawnCrate(world, 520 + i * 46 + row * 23, gy - 22 - row * 45);
    }
    spawnBall(world, 900, gy - 120);
  } else if (name === 'Bridge') {
    const left = add(world, makeStaticBox(300, gy - 140, 40, 280));
    const right = add(world, makeStaticBox(980, gy - 140, 40, 280));
    let prev = left;
    for (let i = 0; i < 7; i++) {
      const seg = spawnPlank(world, 380 + i * 88, gy - 268);
      seg.hw = 46;
      tieRope(world, prev, seg);
      prev = seg;
    }
    tieRope(world, prev, right);
    spawnCrate(world, 640, gy - 320);
    spawnBall(world, 560, gy - 330);
  } else if (name === 'Catapult') {
    spawnWall(world, 430, gy - 48);
    const arm = spawnPlank(world, 430, gy - 130, -0.5);
    const counter = spawnCrate(world, 350, gy - 190, 52);
    tieRope(world, arm, counter);
    const shot = makeCircle(520, gy - 170, 20, 'stone');
    add(world, shot);
    spawnCrate(world, 900, gy - 22);
    spawnCrate(world, 900, gy - 67);
    spawnCrate(world, 900, gy - 112);
  } else if (name === 'Wrecking ball') {
    const anchor = add(world, makeStaticBox(640, 60, 60, 24));
    const ball = makeCircle(430, 300, 34, 'steel');
    ball.vx = 260;
    add(world, ball);
    tieRope(world, anchor, ball);
    for (let i = 0; i < 6; i++) spawnCrate(world, 880, gy - 22 - i * 45);
    spawnCrate(world, 928, gy - 22);
    spawnCrate(world, 928, gy - 67);
  }
}

function burst(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
      life: 0.5 + Math.random() * 0.7, age: 0, color, size: 2 + Math.random() * 3,
    });
  }
}

// Advance the world: physics, bomb fuses, particles, and the tower goal.
export function tickWorld(world, dt, events) {
  world.time += dt;
  stepWorld(world, dt, events);
  for (const ev of events) {
    if (ev.type === 'thud' && ev.strength > 0.35) burst(world, ev.x, ev.y, 4, '#d8c9a3', 90);
  }
  const popped = world.bodies.filter((b) => b.bombAt && world.time >= b.bombAt);
  for (const bomb of popped) {
    explode(world, bomb.x, bomb.y, 240, 2600);
    burst(world, bomb.x, bomb.y, 46, '#ffb347', 320);
    burst(world, bomb.x, bomb.y, 22, '#e4572e', 200);
    events.push({ type: 'boom', x: bomb.x, y: bomb.y, strength: 1 });
    removeBody(world, bomb);
  }
  for (const p of world.particles) {
    p.age += dt;
    p.vy += world.gravity * 0.35 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
  // Goal tracking: tallest resting stack of crates, in crates.
  let highest = 0;
  for (const b of world.bodies) {
    if (b.kind === 'box' && b.material === 'wood' && Math.abs(b.vy) < 40) {
      const height = Math.round((ARENA.groundY - b.y) / 45);
      if (height > highest) highest = height;
    }
  }
  world.peakTower = Math.max(world.peakTower, highest);
  if (!world.goalDone && world.peakTower >= 8) {
    world.goalDone = true;
    world.goal = 'Tower goal done — now try the bridge under Jupiter gravity';
  }
}

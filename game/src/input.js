// Gravitas Yard input: mouse tools (grab/throw, spawn, rope, bomb, erase),
// toolbar clicks, and keyboard shortcuts for tools and gravity.

import { ARENA, GRAVITIES, TOOLS } from './config.js';
import { wake } from './physics.js';
import { hitUi } from './render.js';
import {
  buildPreset, removeBody, setGravity, spawnBall, spawnBomb,
  spawnCrate, spawnPlank, spawnWall, tieRope,
} from './world.js';
import { ensureAudio, playPop } from './audio.js';

export function createUi() {
  return { tool: 'grab', mouse: { x: 0, y: 0 }, grab: null, ropeFrom: null, down: false };
}

function toWorld(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * ARENA.width,
    y: ((event.clientY - rect.top) / rect.height) * ARENA.height,
  };
}

function pickBody(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.kind === 'circle') {
      if (Math.hypot(b.x - x, b.y - y) <= b.radius + 4) return b;
    } else {
      const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
      const dx = x - b.x, dy = y - b.y;
      if (Math.abs(dx * c - dy * s) <= b.hw && Math.abs(dx * s + dy * c) <= b.hh) return b;
    }
  }
  return null;
}

export function attachInput(canvas, world, ui) {
  canvas.addEventListener('pointerdown', (event) => {
    ensureAudio();
    const p = toWorld(canvas, event);
    ui.mouse = p;
    ui.down = true;
    const hit = hitUi(p.x, p.y);
    if (hit) {
      if (hit.kind === 'tool') ui.tool = hit.id;
      if (hit.kind === 'preset') buildPreset(world, hit.id);
      if (hit.kind === 'gravity') setGravity(world, hit.id);
      playPop();
      return;
    }
    if (ui.tool === 'grab') {
      const b = pickBody(world, p.x, p.y);
      if (b && !b.isStatic) { ui.grab = b; wake(b); }
    } else if (ui.tool === 'ball') { spawnBall(world, p.x, p.y); playPop(); }
    else if (ui.tool === 'crate') { spawnCrate(world, p.x, p.y); playPop(); }
    else if (ui.tool === 'plank') { spawnPlank(world, p.x, p.y, event.shiftKey ? Math.PI / 4 : 0); playPop(); }
    else if (ui.tool === 'wall') { spawnWall(world, p.x, p.y); playPop(); }
    else if (ui.tool === 'bomb') { spawnBomb(world, p.x, p.y); playPop(); }
    else if (ui.tool === 'rope') {
      const b = pickBody(world, p.x, p.y);
      if (b) {
        if (!ui.ropeFrom) ui.ropeFrom = b;
        else { tieRope(world, ui.ropeFrom, b); ui.ropeFrom = null; playPop(); }
      }
    } else if (ui.tool === 'erase') {
      const b = pickBody(world, p.x, p.y);
      if (b && !b.isStatic) removeBody(world, b);
    }
  });

  canvas.addEventListener('pointermove', (event) => {
    ui.mouse = toWorld(canvas, event);
  });

  canvas.addEventListener('pointerup', () => {
    ui.down = false;
    ui.grab = null;
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    const toolIndex = '12345678'.indexOf(key);
    if (toolIndex >= 0 && toolIndex < TOOLS.length) ui.tool = TOOLS[toolIndex].id;
    if (key === 'g') setGravity(world, (world.gravityIndex + 1) % GRAVITIES.length);
    if (key === 'c') { world.bodies = world.bodies.filter((b) => b.isStatic); world.ropes = []; }
    if (key === 'r' && world.bodies.length) buildPreset(world, 'Tower');
  });
}

// While the grab tool holds a body, spring it toward the mouse so a fast
// release throws it with the mouse's motion.
export function applyGrab(world, ui) {
  const b = ui.grab;
  if (!b) return;
  if (!world.bodies.includes(b)) { ui.grab = null; return; }
  wake(b);
  b.fx += (ui.mouse.x - b.x) * b.mass * 9;
  b.fy += (ui.mouse.y - b.y) * b.mass * 9 - world.gravity * b.mass;
  b.av *= 0.9;
}

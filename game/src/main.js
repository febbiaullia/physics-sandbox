// Gravitas Yard entry point: canvas setup, fixed-step loop, screenshot mode.

import { ARENA, STEP } from './config.js';
import { playBoom, playThud } from './audio.js';
import { applyGrab, attachInput, createUi } from './input.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { buildPreset, createWorld, tickWorld } from './world.js';

const canvas = document.getElementById('yard');
const ctx = canvas.getContext('2d');
canvas.width = ARENA.width;
canvas.height = ARENA.height;

const world = createWorld();
const ui = createUi();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

if (shotName) {
  stageShot(world, shotName);
  drawWorld(ctx, world, ui);
  requestAnimationFrame(() => {
    drawWorld(ctx, world, ui);
    window.__shotReady = true;
  });
} else {
  buildPreset(world, 'Tower');
  attachInput(canvas, world, ui);
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += elapsed;
    const events = [];
    while (acc >= STEP) {
      applyGrab(world, ui);
      tickWorld(world, STEP, events);
      acc -= STEP;
    }
    for (const ev of events) {
      if (ev.type === 'thud') playThud(ev.strength);
      if (ev.type === 'boom') playBoom();
    }
    drawWorld(ctx, world, ui);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

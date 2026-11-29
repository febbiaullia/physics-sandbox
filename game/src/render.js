// Gravitas Yard renderer: draws the yard, bodies with material texture,
// ropes, particles, the toolbar and the HUD on a 2D canvas.

import { ARENA, GRAVITIES, MATERIALS, PRESETS, TOOLS } from './config.js';
import { boxCorners } from './physics.js';

export const TOOLBAR = { x: 16, y: 14, w: 92, h: 40, gap: 8 };
export const PRESET_BAR = { x: 16, y: 62, w: 118, h: 30, gap: 6 };

function toolRect(i) {
  return { x: TOOLBAR.x + i * (TOOLBAR.w + TOOLBAR.gap), y: TOOLBAR.y, w: TOOLBAR.w, h: TOOLBAR.h };
}

function presetRect(i) {
  return { x: PRESET_BAR.x + i * (PRESET_BAR.w + PRESET_BAR.gap), y: PRESET_BAR.y, w: PRESET_BAR.w, h: PRESET_BAR.h };
}

function gravityRect(i) {
  return { x: ARENA.width - 16 - (i + 1) * 96, y: 14, w: 88, h: 40 };
}

export function hitUi(x, y) {
  for (let i = 0; i < TOOLS.length; i++) {
    const r = toolRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'tool', id: TOOLS[i].id };
  }
  for (let i = 0; i < PRESETS.length; i++) {
    const r = presetRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'preset', id: PRESETS[i] };
  }
  for (let i = 0; i < GRAVITIES.length; i++) {
    const r = gravityRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'gravity', id: i };
  }
  return null;
}

function drawSky(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  grad.addColorStop(0, '#16233d');
  grad.addColorStop(0.65, '#1f3350');
  grad.addColorStop(1, '#2c4258');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 173) % ARENA.width;
    const y = (i * 97) % 300;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawGround(ctx) {
  ctx.fillStyle = '#3a2e22';
  ctx.fillRect(0, ARENA.groundY, ARENA.width, ARENA.height - ARENA.groundY);
  ctx.fillStyle = '#57452f';
  ctx.fillRect(0, ARENA.groundY, ARENA.width, 6);
  ctx.fillStyle = '#2c3542';
  ctx.fillRect(0, 0, ARENA.wall, ARENA.height);
  ctx.fillRect(ARENA.width - ARENA.wall, 0, ARENA.wall, ARENA.height);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = 40; x < ARENA.width; x += 80) ctx.fillRect(x, ARENA.groundY + 14, 44, 3);
}

function woodGrain(ctx, b) {
  ctx.strokeStyle = 'rgba(90,55,20,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(-b.hw + 3, i * b.hh * 0.45);
    ctx.lineTo(b.hw - 3, i * b.hh * 0.45 + 2);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,55,20,0.55)';
  ctx.strokeRect(-b.hw + 4, -b.hh + 4, b.hw * 2 - 8, b.hh * 2 - 8);
}

function drawBody(ctx, b, world) {
  const m = MATERIALS[b.material];
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.rotate(b.angle);
  ctx.fillStyle = m.fill;
  ctx.strokeStyle = m.edge;
  ctx.lineWidth = 2.5;
  if (b.kind === 'circle') {
    ctx.beginPath();
    ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(-b.radius * 0.35, -b.radius * 0.35, b.radius * 0.28, 0, Math.PI * 2);
    ctx.fill();
    if (b.bombAt) {
      const left = Math.max(0, b.bombAt - world.time);
      ctx.fillStyle = left < 0.4 ? '#ff3b30' : '#ffd60a';
      ctx.beginPath();
      ctx.arc(0, -b.radius - 6, 4 + Math.sin(world.time * 20) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
    ctx.strokeRect(-b.hw, -b.hh, b.hw * 2, b.hh * 2);
    if (b.material === 'wood') woodGrain(ctx, b);
    if (b.material === 'stone') {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(-b.hw + 5, -3, b.hw * 2 - 10, 2);
      ctx.fillRect(-b.hw + 5, b.hh * 0.4, b.hw * 2 - 10, 2);
    }
    if (b.isStatic) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(-b.hw, -b.hh, b.hw * 2, 5);
    }
  }
  ctx.restore();
}

function drawRopes(ctx, world) {
  ctx.strokeStyle = '#e8dcc3';
  ctx.lineWidth = 2.5;
  for (const rope of world.ropes) {
    ctx.beginPath();
    ctx.moveTo(rope.a.x, rope.a.y);
    const midX = (rope.a.x + rope.b.x) / 2;
    const dist = Math.hypot(rope.b.x - rope.a.x, rope.b.y - rope.a.y);
    const sag = Math.max(0, rope.length - dist) * 0.25;
    const midY = (rope.a.y + rope.b.y) / 2 + sag;
    ctx.quadraticCurveTo(midX, midY, rope.b.x, rope.b.y);
    ctx.stroke();
  }
}

function button(ctx, r, label, active) {
  ctx.fillStyle = active ? '#e4572e' : 'rgba(16,24,40,0.82)';
  ctx.strokeStyle = active ? '#ffb59d' : '#5d7186';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f2f5f9';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
}

function drawUi(ctx, world, ui) {
  TOOLS.forEach((tool, i) => button(ctx, toolRect(i), tool.name, ui.tool === tool.id));
  PRESETS.forEach((name, i) => button(ctx, presetRect(i), name, false));
  GRAVITIES.forEach((g, i) => button(ctx, gravityRect(i), g.name, world.gravityIndex === i));
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(10,16,28,0.72)';
  ctx.beginPath();
  ctx.roundRect(16, ARENA.height - 52, 760, 38, 8);
  ctx.fill();
  ctx.fillStyle = '#f2f5f9';
  ctx.font = '14px system-ui, sans-serif';
  const tool = TOOLS.find((t) => t.id === ui.tool);
  ctx.fillText(`${tool.name}: ${tool.hint}`, 28, ARENA.height - 33);
  ctx.textAlign = 'right';
  ctx.fillStyle = world.goalDone ? '#7ee787' : '#ffd60a';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(`Goal: ${world.goal}`, ARENA.width - 24, ARENA.height - 33);
  ctx.fillStyle = 'rgba(242,245,249,0.75)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Parts: ${world.bodies.length} · Tower peak: ${world.peakTower} crates`, ARENA.width - 24, 68);
  if (ui.ropeFrom) {
    ctx.strokeStyle = '#ffd60a';
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(ui.ropeFrom.x, ui.ropeFrom.y);
    ctx.lineTo(ui.mouse.x, ui.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

export function drawWorld(ctx, world, ui) {
  drawSky(ctx);
  drawGround(ctx);
  drawRopes(ctx, world);
  for (const b of world.bodies) drawBody(ctx, b, world);
  for (const p of world.particles) {
    ctx.globalAlpha = 1 - p.age / p.life;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  if (ui.grab) {
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ui.grab.x, ui.grab.y);
    ctx.lineTo(ui.mouse.x, ui.mouse.y);
    ctx.stroke();
  }
  drawUi(ctx, world, ui);
}

export { boxCorners };

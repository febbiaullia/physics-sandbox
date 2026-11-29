// Gravitas Yard rigid-body engine: circles and oriented boxes, impulse contacts
// with friction and restitution, rope constraints, and sleeping bodies.
// Written for this game; no library. Units are pixels and seconds.

import { MATERIALS } from './config.js';

let nextId = 1;

export function makeCircle(x, y, radius, material = 'rubber') {
  const m = MATERIALS[material];
  const mass = Math.PI * radius * radius * m.density * 0.001;
  return body({ kind: 'circle', x, y, radius, material, mass, inertia: 0.5 * mass * radius * radius });
}

export function makeBox(x, y, width, height, material = 'wood', angle = 0) {
  const m = MATERIALS[material];
  const mass = width * height * m.density * 0.001;
  return body({ kind: 'box', x, y, hw: width / 2, hh: height / 2, angle, material, mass, inertia: (mass * (width * width + height * height)) / 12 });
}

function body(fields) {
  return {
    id: nextId++,
    vx: 0, vy: 0, av: 0, fx: 0, fy: 0, torque: 0,
    angle: 0, sleep: 0, asleep: false, isStatic: false, bombAt: 0,
    ...fields,
  };
}

export function makeStaticBox(x, y, width, height, angle = 0) {
  const b = makeBox(x, y, width, height, 'stone', angle);
  b.isStatic = true;
  b.mass = Infinity;
  b.inertia = Infinity;
  return b;
}

// Corners of an oriented box, in world space.
export function boxCorners(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const local = [[-b.hw, -b.hh], [b.hw, -b.hh], [b.hw, b.hh], [-b.hw, b.hh]];
  return local.map(([lx, ly]) => ({ x: b.x + lx * c - ly * s, y: b.y + lx * s + ly * c }));
}

function axesOf(b) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

function project(points, axis) {
  let min = Infinity, max = -Infinity;
  for (const p of points) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

// SAT for two boxes; returns the smallest-overlap axis and depth, or null.
function collideBoxes(a, b) {
  const pa = boxCorners(a), pb = boxCorners(b);
  let best = null;
  for (const axis of [...axesOf(a), ...axesOf(b)]) {
    const ra = project(pa, axis), rb = project(pb, axis);
    const overlap = Math.min(ra.max, rb.max) - Math.max(ra.min, rb.min);
    if (overlap <= 0) return null;
    if (!best || overlap < best.depth) best = { nx: axis.x, ny: axis.y, depth: overlap };
  }
  if ((b.x - a.x) * best.nx + (b.y - a.y) * best.ny < 0) { best.nx = -best.nx; best.ny = -best.ny; }
  // Contact point: deepest corner of each box inside the other, averaged.
  const inside = (p, box) => {
    const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
    const dx = p.x - box.x, dy = p.y - box.y;
    return Math.abs(dx * c - dy * s) <= box.hw && Math.abs(dx * s + dy * c) <= box.hh;
  };
  const hits = [...pa.filter((p) => inside(p, b)), ...pb.filter((p) => inside(p, a))];
  const point = hits.length
    ? { x: hits.reduce((t, p) => t + p.x, 0) / hits.length, y: hits.reduce((t, p) => t + p.y, 0) / hits.length }
    : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  return { ...best, point };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle), s = Math.sin(-box.angle);
  const dx = circle.x - box.x, dy = circle.y - box.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  const cx = Math.max(-box.hw, Math.min(box.hw, lx));
  const cy = Math.max(-box.hh, Math.min(box.hh, ly));
  const ddx = lx - cx, ddy = ly - cy;
  const d2 = ddx * ddx + ddy * ddy;
  if (d2 > circle.radius * circle.radius) return null;
  const wc = Math.cos(box.angle), ws = Math.sin(box.angle);
  const point = { x: box.x + cx * wc - cy * ws, y: box.y + cx * ws + cy * wc };
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    return { nx: (ddx / d) * wc - (ddy / d) * ws, ny: (ddx / d) * ws + (ddy / d) * wc, depth: circle.radius - d, point, flip: true };
  }
  // Centre inside the box: push out along the shallower local axis.
  const pushX = box.hw - Math.abs(lx), pushY = box.hh - Math.abs(ly);
  const local = pushX < pushY ? { x: Math.sign(lx) || 1, y: 0, depth: pushX + circle.radius } : { x: 0, y: Math.sign(ly) || 1, depth: pushY + circle.radius };
  return { nx: local.x * wc - local.y * ws, ny: local.x * ws + local.y * wc, depth: local.depth, point, flip: true };
}

function collideCircles(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const r = a.radius + b.radius;
  const d2 = dx * dx + dy * dy;
  if (d2 >= r * r || d2 === 0) return null;
  const d = Math.sqrt(d2);
  return { nx: dx / d, ny: dy / d, depth: r - d, point: { x: a.x + (dx / d) * a.radius, y: a.y + (dy / d) * a.radius } };
}

// Normal always points from a to b.
function collide(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') return collideCircles(a, b);
  if (a.kind === 'box' && b.kind === 'box') return collideBoxes(a, b);
  if (a.kind === 'circle' && b.kind === 'box') {
    const hit = collideCircleBox(a, b);
    return hit ? { nx: -hit.nx, ny: -hit.ny, depth: hit.depth, point: hit.point } : null;
  }
  return collideCircleBox(b, a);
}

function applyImpulse(a, b, hit, events) {
  const invA = a.isStatic ? 0 : 1 / a.mass;
  const invB = b.isStatic ? 0 : 1 / b.mass;
  const invSum = invA + invB;
  if (invSum === 0) return;
  // Positional correction so resting stacks do not sink.
  const corr = Math.max(hit.depth - 0.4, 0) * 0.7 / invSum;
  a.x -= hit.nx * corr * invA; a.y -= hit.ny * corr * invA;
  b.x += hit.nx * corr * invB; b.y += hit.ny * corr * invB;

  const rax = hit.point.x - a.x, ray = hit.point.y - a.y;
  const rbx = hit.point.x - b.x, rby = hit.point.y - b.y;
  const vax = a.vx - a.av * ray, vay = a.vy + a.av * rax;
  const vbx = b.vx - b.av * rby, vby = b.vy + b.av * rbx;
  const rvx = vbx - vax, rvy = vby - vay;
  const vn = rvx * hit.nx + rvy * hit.ny;
  const invIA = a.isStatic ? 0 : 1 / a.inertia;
  const invIB = b.isStatic ? 0 : 1 / b.inertia;
  const ran = rax * hit.ny - ray * hit.nx;
  const rbn = rbx * hit.ny - rby * hit.nx;
  const denom = invSum + ran * ran * invIA + rbn * rbn * invIB;
  if (vn < 0) {
    const e = Math.min(MATERIALS[a.material].restitution, MATERIALS[b.material].restitution);
    const j = (-(1 + e) * vn) / denom;
    a.vx -= j * hit.nx * invA; a.vy -= j * hit.ny * invA; a.av -= ran * j * invIA;
    b.vx += j * hit.nx * invB; b.vy += j * hit.ny * invB; b.av += rbn * j * invIB;
    if (events && -vn > 90) events.push({ type: 'thud', x: hit.point.x, y: hit.point.y, strength: Math.min(1, -vn / 700) });
    // Friction along the tangent, clamped by the normal impulse.
    const tx = -hit.ny, ty = hit.nx;
    const vt = rvx * tx + rvy * ty;
    const rat = rax * ty - ray * tx, rbt = rbx * ty - rby * tx;
    const denomT = invSum + rat * rat * invIA + rbt * rbt * invIB;
    const mu = Math.sqrt(MATERIALS[a.material].friction * MATERIALS[b.material].friction);
    let jt = -vt / denomT;
    jt = Math.max(-mu * j, Math.min(mu * j, jt));
    a.vx -= jt * tx * invA; a.vy -= jt * ty * invA; a.av -= rat * jt * invIA;
    b.vx += jt * tx * invB; b.vy += jt * ty * invB; b.av += rbt * jt * invIB;
  }
  wake(a); wake(b);
}

export function wake(b) {
  if (!b.isStatic) { b.asleep = false; b.sleep = 0; }
}

function solveRope(rope) {
  const { a, b, length } = rope;
  const dx = b.x - a.x, dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.0001;
  if (d <= length) return; // a rope only pulls, never pushes
  const invA = a.isStatic ? 0 : 1 / a.mass;
  const invB = b.isStatic ? 0 : 1 / b.mass;
  const invSum = invA + invB;
  if (invSum === 0) return;
  const nx = dx / d, ny = dy / d;
  const stretch = (d - length) * 0.85;
  a.x += nx * stretch * (invA / invSum); a.y += ny * stretch * (invA / invSum);
  b.x -= nx * stretch * (invB / invSum); b.y -= ny * stretch * (invB / invSum);
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn > 0) {
    const j = vn / invSum;
    a.vx += j * nx * invA; a.vy += j * ny * invA;
    b.vx -= j * nx * invB; b.vy -= j * ny * invB;
  }
  wake(a); wake(b);
}

// One fixed step. `events` collects thuds for sound and particles.
export function stepWorld(world, dt, events) {
  const { bodies, ropes, gravity, bounds } = world;
  for (const b of bodies) {
    if (b.isStatic || b.asleep) continue;
    b.vy += gravity * dt;
    b.vx += (b.fx / b.mass) * dt;
    b.vy += (b.fy / b.mass) * dt;
    b.av += (b.torque / b.inertia) * dt;
    b.fx = 0; b.fy = 0; b.torque = 0;
    b.vx *= 0.999; b.vy *= 0.999; b.av *= 0.995;
    b.x += b.vx * dt; b.y += b.vy * dt; b.angle += b.av * dt;
  }
  for (let iter = 0; iter < 3; iter++) {
    for (const rope of ropes) solveRope(rope);
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j];
        if (a.isStatic && b.isStatic) continue;
        if (a.asleep && b.asleep) continue;
        const hit = collide(a, b);
        if (hit) applyImpulse(a, b, hit, iter === 0 ? events : null);
      }
    }
  }
  // Arena bounds: floor, ceiling and side walls as hard clamps with bounce.
  for (const b of bodies) {
    if (b.isStatic) continue;
    const reach = b.kind === 'circle' ? b.radius : Math.hypot(b.hw, b.hh);
    // For boxes the floor clamp uses the lowest corner, not the circumscribed
    // radius, so a flat crate rests on its face instead of floating.
    let floorReach = reach;
    if (b.kind === 'box') {
      floorReach = Math.abs(b.hw * Math.sin(b.angle)) + Math.abs(b.hh * Math.cos(b.angle));
    }
    const e = MATERIALS[b.material].restitution * 0.6;
    if (b.y + floorReach > bounds.groundY) { b.y = bounds.groundY - floorReach; if (b.vy > 0) b.vy = -b.vy * e; b.vx *= 0.92; b.av *= 0.8; }
    if (b.y - reach < 0) { b.y = reach; if (b.vy < 0) b.vy = -b.vy * e; }
    if (b.x - reach < bounds.wall) { b.x = bounds.wall + reach; if (b.vx < 0) b.vx = -b.vx * e; }
    if (b.x + reach > bounds.width - bounds.wall) { b.x = bounds.width - bounds.wall - reach; if (b.vx > 0) b.vx = -b.vx * e; }
    // Sleep when slow for a while, so towers settle instead of jittering.
    const speed = Math.hypot(b.vx, b.vy) + Math.abs(b.av) * 30;
    if (speed < 9) { b.sleep += dt; if (b.sleep > 0.6) { b.asleep = true; b.vx = 0; b.vy = 0; b.av = 0; } }
    else b.sleep = 0;
  }
}

// Radial blast: push every dynamic body away from (x, y) with falloff.
export function explode(world, x, y, radius, power) {
  for (const b of world.bodies) {
    if (b.isStatic) continue;
    const dx = b.x - x, dy = b.y - y;
    const d = Math.hypot(dx, dy);
    if (d > radius) continue;
    const fall = 1 - d / radius;
    const dir = d < 1 ? { x: 0, y: -1 } : { x: dx / d, y: dy / d };
    const impulse = power * fall / b.mass;
    b.vx += dir.x * impulse * 0.02;
    b.vy += dir.y * impulse * 0.02 - 160 * fall;
    b.av += (Math.random() - 0.5) * 6 * fall;
    wake(b);
  }
}

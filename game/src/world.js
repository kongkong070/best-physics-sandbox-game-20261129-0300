/* Gravity Yard — the world: materials, spawn presets, the gold-crate
   challenge, explosions and particles. The physics engine moves bodies;
   this module decides what exists and what counts as a result. */

import { makeBody } from './physics.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;
export const GROUND_Y = 660;
export const MAX_BODIES = 140;

export const MATERIALS = {
  ball: { kind: 'circle', r: 22, density: 0.7, restitution: 0.72, friction: 0.35, color: '#e4572e', material: 'rubber' },
  box: { kind: 'box', w: 56, h: 56, density: 1.0, restitution: 0.15, friction: 0.5, color: '#c98f4e', material: 'wood' },
  plank: { kind: 'box', w: 150, h: 18, density: 2.0, restitution: 0.1, friction: 0.55, color: '#a4713a', material: 'wood' },
  wheel: { kind: 'circle', r: 34, density: 2.6, restitution: 0.25, friction: 0.8, color: '#5a6270', material: 'steel' },
  glass: { kind: 'box', w: 90, h: 90, density: 0.5, restitution: 0.3, friction: 0.2, color: '#9fd8e8', material: 'glass', breakable: true, breakAt: 260 },
  gold: { kind: 'box', w: 52, h: 52, density: 1.4, restitution: 0.2, friction: 0.5, color: '#f2b705', material: 'gold', gold: true },
};

/* A deterministic little RNG so demo scenes and screenshots repeat. */
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return function random() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createWorld() {
  const world = {
    bodies: [],
    particles: [],
    gravity: 1400,
    gravitySign: 1,
    score: 0,
    brokenCount: 0,
    explodedCount: 0,
    shake: 0,
    challengeActive: false,
    targetZone: { x: 1050, y: GROUND_Y - 46, w: 190, h: 92 },
    onImpact: null,
    onScore: null,
    onBreak: null,
  };
  addBounds(world);
  return world;
}

function addBounds(world) {
  const ground = makeBody({
    kind: 'box', x: WORLD_WIDTH / 2, y: GROUND_Y + 30, w: WORLD_WIDTH + 400, h: 60,
    static: true, friction: 0.6, color: '#3d4a2f', material: 'ground',
  });
  const leftWall = makeBody({
    kind: 'box', x: -30, y: WORLD_HEIGHT / 2, w: 60, h: WORLD_HEIGHT + 400,
    static: true, color: '#2c3440', material: 'wall',
  });
  const rightWall = makeBody({
    kind: 'box', x: WORLD_WIDTH + 30, y: WORLD_HEIGHT / 2, w: 60, h: WORLD_HEIGHT + 400,
    static: true, color: '#2c3440', material: 'wall',
  });
  const ceiling = makeBody({
    kind: 'box', x: WORLD_WIDTH / 2, y: -30, w: WORLD_WIDTH + 400, h: 60,
    static: true, color: '#2c3440', material: 'wall',
  });
  world.bodies.push(ground, leftWall, rightWall, ceiling);
}

export function spawnBody(world, type, x, y, extra = {}) {
  if (world.bodies.length >= MAX_BODIES + 4) return null;
  const spec = MATERIALS[type];
  if (!spec) return null;
  const body = makeBody({ ...spec, x, y, ...extra });
  world.bodies.push(body);
  return body;
}

export function spawnPlatform(world, x, y, w, h) {
  const platform = makeBody({
    kind: 'box', x, y, w, h, static: true,
    friction: 0.5, color: '#6b5b3e', material: 'wood',
  });
  world.bodies.push(platform);
  return platform;
}

export function clearDynamic(world) {
  world.bodies = world.bodies.filter((b) => b.static);
  world.particles = [];
  world.score = 0;
  world.challengeActive = false;
}

export function removeBody(world, body) {
  const index = world.bodies.indexOf(body);
  if (index >= 0) world.bodies.splice(index, 1);
}

/* A burst of sparks and dust at a point. */
export function burst(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.3 + Math.random() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 120,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      size: 2 + Math.random() * 4,
      color,
    });
  }
}

/* An explosion: radial impulse that falls off with distance, plus debris. */
export function explode(world, x, y, power = 900) {
  world.explodedCount++;
  world.shake = 14;
  burst(world, x, y, 42, '#ff9f1c', 520);
  burst(world, x, y, 24, '#e4572e', 380);
  burst(world, x, y, 16, '#8d99ae', 240);
  for (const body of world.bodies) {
    if (body.static) continue;
    const dx = body.x - x;
    const dy = body.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    const radius = 320;
    if (dist > radius) continue;
    const falloff = 1 - dist / radius;
    const force = power * falloff;
    body.vx += (dx / dist) * force;
    body.vy += (dy / dist) * force - 180 * falloff;
    body.angVel += (Math.random() - 0.5) * 9;
  }
}

/* Shatter a breakable body into shards. */
export function shatter(world, body) {
  const shards = 4;
  const size = body.kind === 'circle' ? body.r : Math.min(body.hw, body.hh);
  for (let i = 0; i < shards; i++) {
    const shard = makeBody({
      kind: 'box',
      x: body.x + (Math.random() - 0.5) * size,
      y: body.y + (Math.random() - 0.5) * size,
      w: size * 0.7, h: size * 0.5,
      angle: Math.random() * Math.PI,
      vx: (Math.random() - 0.5) * 320,
      vy: -Math.random() * 260,
      density: 0.4, restitution: 0.3, friction: 0.3,
      color: body.color, material: 'shard',
    });
    world.bodies.push(shard);
  }
  burst(world, body.x, body.y, 18, body.color, 260);
  world.brokenCount++;
  world.onBreak?.(body);
  removeBody(world, body);
}

/* Hard impacts break glass, spark metal and thud wood. */
export function handleImpact(world, a, b, impulse, contact) {
  for (const body of [a, b]) {
    if (body.breakable && impulse > body.breakAt) {
      shatter(world, body);
      return;
    }
  }
  if (impulse > 700) {
    burst(world, contact.px, contact.py, 6, '#ffd166', 160);
  }
}

/* Score gold crates that rest inside the green target zone. */
export function scoreZone(world) {
  const zone = world.targetZone;
  for (const body of world.bodies) {
    if (!body.gold || body.scored) continue;
    const inside = body.x > zone.x - zone.w / 2 && body.x < zone.x + zone.w / 2
      && body.y > zone.y - zone.h / 2 && body.y < zone.y + zone.h / 2;
    if (inside && Math.abs(body.vx) < 60 && Math.abs(body.vy) < 60) {
      body.scored = true;
      world.score += 100;
      burst(world, body.x, body.y, 26, '#ffd700', 300);
      world.onScore?.(body, world.score);
    }
  }
}

export function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 900 * dt;
    p.vx *= 0.99;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 40);
}

/* ---- Build presets: one call, one readable structure. ---- */

export function buildTower(world, random) {
  const baseX = 290;
  const baseY = GROUND_Y;
  // Level pitch 76 = crate 56 + plank 18 + 2 gap, so nothing spawns overlapped.
  for (let level = 0; level < 6; level++) {
    const y = baseY - 28 - level * 76;
    const jitter = (random() - 0.5) * 4;
    spawnBody(world, 'box', baseX - 58 + jitter, y, { angle: (random() - 0.5) * 0.02 });
    spawnBody(world, 'box', baseX + jitter, y, { angle: (random() - 0.5) * 0.02 });
    spawnBody(world, 'box', baseX + 58 + jitter, y, { angle: (random() - 0.5) * 0.02 });
    spawnBody(world, 'plank', baseX, y - 37, { angle: (random() - 0.5) * 0.01 });
  }
  spawnBody(world, 'gold', baseX, baseY - 28 - 6 * 76 - 30);
}

export function buildBridge(world) {
  spawnPlatform(world, 700, 520, 90, 22);
  spawnPlatform(world, 1150, 520, 90, 22);
  // One long plank spanning both platforms, resting on their tops.
  spawnBody(world, 'plank', 925, 500, { w: 360 });
  spawnBody(world, 'wheel', 820, 440);
  spawnBody(world, 'ball', 1100, 430);
}

export function buildDomino(world, random) {
  const startX = 480;
  for (let i = 0; i < 8; i++) {
    const x = startX + i * 62;
    spawnBody(world, 'box', x, GROUND_Y - 46, {
      w: 16, h: 92, angle: (random() - 0.5) * 0.03, color: i % 3 === 0 ? '#e4572e' : '#2a9d8f',
    });
  }
  spawnBody(world, 'ball', startX - 70, GROUND_Y - 22, { vx: 260 });
}

export function buildPyramid(world) {
  const baseX = 500;
  const rows = 5;
  for (let row = 0; row < rows; row++) {
    const count = rows - row;
    const y = GROUND_Y - 28 - row * 57;
    for (let i = 0; i < count; i++) {
      const x = baseX + (i - (count - 1) / 2) * 58;
      spawnBody(world, 'box', x, y);
    }
  }
  spawnBody(world, 'gold', baseX, GROUND_Y - 28 - rows * 57 - 30);
}

/* The challenge: a gold-topped tower on a platform, far from the zone. */
export function buildChallenge(world, random) {
  clearDynamic(world);
  world.challengeActive = true;
  spawnPlatform(world, 330, 540, 260, 22);
  for (let level = 0; level < 4; level++) {
    const y = 540 - 11 - 28 - level * 76;
    spawnBody(world, 'box', 280, y);
    spawnBody(world, 'box', 338, y);
    spawnBody(world, 'box', 396, y);
    spawnBody(world, 'plank', 338, y - 37);
  }
  spawnBody(world, 'gold', 308, 540 - 11 - 28 - 4 * 76 - 30);
  spawnBody(world, 'gold', 368, 540 - 11 - 28 - 4 * 76 - 30);
  spawnBody(world, 'ball', 120, 300, { vx: 120 });
  spawnBody(world, 'wheel', 620, 300);
}

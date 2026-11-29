/* Gravity Yard — the game loop: fixed-step physics, HUD wiring, the
   challenge score, and deterministic demo scenes for screenshots. */

import { stepWorld } from './physics.js';
import {
  createWorld, spawnBody, explode, clearDynamic, scoreZone,
  updateParticles, handleImpact, buildTower, buildBridge, buildDomino,
  buildPyramid, buildChallenge, makeRng, GROUND_Y, WORLD_WIDTH,
} from './world.js';
import { drawScene } from './render.js';
import { createInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shotMode = params.get('shot') || '';
const demoMode = params.get('demo') === '1' || shotMode !== '';

const world = createWorld();
world.onImpact = (a, b, impulse, contact) => handleImpact(world, a, b, impulse, contact);
world.onScore = (body, score) => {
  showToast(`★ Gold crate landed! +100 — score ${score}`);
  updateResult();
};

const $ = (id) => document.getElementById(id);
const toastEl = $('toast');
let toastTimer = 0;

function showToast(text) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function updateHud() {
  const dynamic = world.bodies.filter((b) => !b.static).length;
  $('stat-bodies').textContent = `Bodies ${dynamic}`;
  $('stat-score').textContent = `★ Score ${world.score}`;
  $('stat-gravity').textContent = world.gravitySign > 0 ? '↓ Gravity' : '↑ Gravity';
}

function updateResult() {
  const scored = world.bodies.filter((b) => b.gold && b.scored).length;
  const gold = world.bodies.filter((b) => b.gold).length;
  if (world.challengeActive) {
    $('stat-result').textContent = gold > 0
      ? `Challenge: ${scored} of ${gold} gold crates in the zone — score ${world.score}`
      : 'Challenge complete! Build another tower.';
  } else if (world.brokenCount > 0) {
    $('stat-result').textContent = `${world.brokenCount} panes shattered · ${world.explodedCount} explosions · score ${world.score}`;
  } else {
    $('stat-result').textContent = 'Build something, then break it.';
  }
}

const input = createInput(world, canvas, {
  onSpawn: () => updateHud(),
  onExplode: () => updateResult(),
  onToolChange: (tool) => {
    document.querySelectorAll('#toolbar .tool').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
    $('hint').textContent = tool === 'grab'
      ? 'Drag a body to pick it up and throw it · Space flips gravity'
      : tool === 'bomb'
        ? 'Click anywhere to detonate · Space flips gravity'
        : tool === 'erase'
          ? 'Click a body to remove it · Space flips gravity'
          : 'Click to spawn · drag with Grab · Space flips gravity · 1–7 switch tools';
  },
  onPreset: (name) => {
    showToast(`Built a ${name} — now knock it down!`);
    updateHud();
  },
  onChallenge: () => {
    showToast('Challenge! Knock the gold crates into the green zone ★');
    updateHud();
    updateResult();
  },
  onFlipGravity: () => {
    world.gravitySign *= -1;
    showToast(world.gravitySign > 0 ? 'Gravity: down ↓' : 'Gravity: UP ↑ — everything falls skyward!');
    updateHud();
  },
  onClear: () => {
    clearDynamic(world);
    showToast('Yard cleared.');
    updateHud();
    updateResult();
  },
});

document.querySelectorAll('#toolbar .tool').forEach((btn) => {
  btn.addEventListener('click', () => input.setTool(btn.dataset.tool));
});
document.querySelectorAll('#toolbar .preset').forEach((btn) => {
  btn.addEventListener('click', () => input.runPreset(btn.dataset.preset));
});
$('btn-gravity').addEventListener('click', () => {
  world.gravitySign *= -1;
  showToast(world.gravitySign > 0 ? 'Gravity: down ↓' : 'Gravity: UP ↑ — everything falls skyward!');
  updateHud();
});
$('btn-shake').addEventListener('click', () => {
  world.shake = 12;
  for (const body of world.bodies) {
    if (body.static) continue;
    body.vx += (Math.random() - 0.5) * 300;
    body.vy -= Math.random() * 200;
  }
});
$('btn-clear').addEventListener('click', () => {
  clearDynamic(world);
  updateHud();
  updateResult();
});
$('btn-challenge').addEventListener('click', () => input.runChallenge());

/* ---- Opening scene: a small yard already built, ready to play. ---- */
function openingScene(random) {
  buildTower(world, random);
  buildDomino(world, random);
  spawnBody(world, 'ball', 1080, 200);
  spawnBody(world, 'wheel', 950, 180);
  spawnBody(world, 'glass', 760, GROUND_Y - 45);
}

/* ---- Deterministic demo scenes for screenshots (?shot=...). ---- */
function demoScene(mode) {
  const random = makeRng(seed);
  if (mode === 'start') {
    buildTower(world, random);
    buildBridge(world);
    buildDomino(world, random);
    spawnBody(world, 'glass', 700, 464);
    spawnBody(world, 'ball', 1000, 200);
    world.demoBombAt = null;
  } else if (mode === 'play') {
    buildChallenge(world, random);
    spawnBody(world, 'ball', 120, 200, { vx: 420 });
    spawnBody(world, 'wheel', 700, 160);
    world.demoBombAt = { x: 338, y: 420, at: 1.1 };
    world.demoBombDone = false;
  } else if (mode === 'end') {
    // A yard after the collapse: planks and crates scattered, gold scored.
    buildTower(world, random);
    buildDomino(world, random);
    for (const body of world.bodies) {
      if (body.static) continue;
      body.x = 150 + random() * 700;
      body.y = GROUND_Y - 20 - random() * 90;
      body.angle = (random() - 0.5) * 1.2;
      body.vx = 0;
      body.vy = 0;
    }
    const golds = world.bodies.filter((b) => b.gold);
    golds.forEach((g, i) => {
      g.x = 1010 + i * 60;
      g.y = GROUND_Y - 26;
      g.angle = 0;
      g.scored = true;
    });
    world.score = 100 * golds.length;
    world.brokenCount = 3;
    world.explodedCount = 1;
    world.challengeActive = true;
    updateResult();
  }
  updateHud();
}

if (demoMode) {
  demoScene(shotMode || 'start');
} else {
  openingScene(makeRng(seed));
  updateHud();
}

/* ---- Fixed-step loop: 120 Hz physics, render every frame. Each 120 Hz
   step runs as 4 substeps of 1/480 s: a heavy plank between crate layers
   only settles with the smaller step. ---- */
const STEP = 1 / 120;
const SUBSTEPS = 4;
let accumulator = 0;
let lastTime = performance.now();
let fpsFrames = 0;
let fpsTime = 0;
let elapsed = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;
  accumulator += dt;

  if (world.demoBombAt && !world.demoBombDone && elapsed >= world.demoBombAt.at) {
    world.demoBombDone = true;
    explode(world, world.demoBombAt.x, world.demoBombAt.y, 1000);
  }

  let steps = 0;
  while (accumulator >= STEP && steps < 8) {
    input.applyGrab(STEP);
    for (let sub = 0; sub < SUBSTEPS; sub++) stepWorld(world, STEP / SUBSTEPS);
    accumulator -= STEP;
    steps++;
  }
  scoreZone(world);
  updateParticles(world, dt);

  drawScene(ctx, world, {
    ghostTool: input.ghostTool,
    mouseX: input.mouseX,
    mouseY: input.mouseY,
    dragging: input.dragging,
    dragBody: input.dragBody,
  }, elapsed);

  fpsFrames++;
  fpsTime += dt;
  if (fpsTime >= 0.5) {
    $('stat-fps').textContent = `${Math.round(fpsFrames / fpsTime)} fps`;
    fpsFrames = 0;
    fpsTime = 0;
    updateHud();
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

/* A hook for playtests: live state and scripted actions. */
window.__yard = {
  world,
  input,
  state() {
    return {
      bodies: world.bodies.filter((b) => !b.static).length,
      score: world.score,
      broken: world.brokenCount,
      exploded: world.explodedCount,
      gravity: world.gravitySign,
    };
  },
  bomb(x, y) { explode(world, x, y); },
  flip() { world.gravitySign *= -1; },
  challenge() { input.runChallenge(); },
};

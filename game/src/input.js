/* Gravity Yard — input: mouse tools, keyboard shortcuts, and the grab
   spring that lets the player pick bodies up and throw them. */

import { spawnBody, explode, removeBody, buildTower, buildBridge, buildDomino, buildPyramid, buildChallenge, makeRng } from './world.js';

export const TOOLS = ['ball', 'box', 'plank', 'wheel', 'glass', 'grab', 'bomb', 'erase'];
export const TOOL_KEYS = { 1: 'ball', 2: 'box', 3: 'plank', 4: 'wheel', 5: 'glass', 6: 'grab', 7: 'bomb', 8: 'erase' };

export function createInput(world, canvas, hooks) {
  const input = {
    tool: 'ball',
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    dragBody: null,
    dragging: false,
    ghostTool: 'ball',
  };

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function bodyAt(x, y) {
    let found = null;
    for (const body of world.bodies) {
      if (body.static) continue;
      const dx = x - body.x;
      const dy = y - body.y;
      if (body.kind === 'circle') {
        if (dx * dx + dy * dy <= body.r * body.r) found = body;
      } else {
        const local = rotatePoint(dx, dy, -body.angle);
        if (Math.abs(local.x) <= body.hw && Math.abs(local.y) <= body.hh) found = body;
      }
    }
    return found;
  }

  function rotatePoint(x, y, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return { x: x * c - y * s, y: x * s + y * c };
  }

  function useTool(x, y) {
    switch (input.tool) {
      case 'ball':
      case 'box':
      case 'plank':
      case 'wheel':
      case 'glass':
        spawnBody(world, input.tool, x, y, { angle: (Math.random() - 0.5) * 0.2 });
        hooks.onSpawn?.(input.tool);
        break;
      case 'bomb':
        explode(world, x, y);
        hooks.onExplode?.();
        break;
      case 'erase': {
        const hit = bodyAt(x, y);
        if (hit) removeBody(world, hit);
        break;
      }
      case 'grab': {
        const hit = bodyAt(x, y);
        if (hit) {
          input.dragBody = hit;
          input.dragging = true;
        }
        break;
      }
      default:
        break;
    }
  }

  canvas.addEventListener('mousedown', (event) => {
    const pos = canvasPos(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
    input.mouseDown = true;
    useTool(pos.x, pos.y);
  });

  canvas.addEventListener('mousemove', (event) => {
    const pos = canvasPos(event);
    input.mouseX = pos.x;
    input.mouseY = pos.y;
  });

  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
    input.dragBody = null;
    input.dragging = false;
  });

  /* The grab spring: pull the held body toward the mouse each frame. */
  input.applyGrab = function applyGrab(dt) {
    const body = input.dragBody;
    if (!body || !input.mouseDown) return;
    const kx = 0.02;
    const dx = input.mouseX - body.x;
    const dy = input.mouseY - body.y;
    body.vx += dx * kx * 60 * dt * 8;
    body.vy += dy * kx * 60 * dt * 8;
    body.vx *= 0.86;
    body.vy *= 0.86;
    body.angVel *= 0.9;
  };

  input.setTool = function setTool(tool) {
    if (!TOOLS.includes(tool)) return;
    input.tool = tool;
    input.ghostTool = ['ball', 'box', 'plank', 'wheel', 'glass', 'bomb'].includes(tool) ? tool : null;
    hooks.onToolChange?.(tool);
  };

  input.runPreset = function runPreset(name) {
    const random = makeRng((Date.now() % 100000) + name.length * 7919);
    if (name === 'tower') buildTower(world, random);
    else if (name === 'bridge') buildBridge(world);
    else if (name === 'domino') buildDomino(world, random);
    else if (name === 'pyramid') buildPyramid(world);
    hooks.onPreset?.(name);
  };

  input.runChallenge = function runChallenge() {
    buildChallenge(world, makeRng(Date.now() % 100000));
    hooks.onChallenge?.();
  };

  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA')) return;
    const key = event.key.toLowerCase();
    if (TOOL_KEYS[event.key]) {
      input.setTool(TOOL_KEYS[event.key]);
      return;
    }
    if (key === 'b') input.setTool('ball');
    else if (key === 'x') input.setTool('box');
    else if (key === 'p') input.setTool('plank');
    else if (key === 'w') input.setTool('wheel');
    else if (key === 'g') input.setTool('glass');
    else if (key === 'v') input.setTool('grab');
    else if (key === 'e') input.setTool('bomb');
    else if (key === ' ') {
      event.preventDefault();
      hooks.onFlipGravity?.();
    } else if (key === 'c') {
      hooks.onClear?.();
    } else if (key === 'delete' || key === 'backspace') {
      input.setTool('erase');
    }
  });

  return input;
}

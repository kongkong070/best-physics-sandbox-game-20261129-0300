/* Gravity Yard — rendering: the yard, its materials, particles, the
   target zone, and the ghost preview of the tool about to be placed. */

import { WORLD_WIDTH, WORLD_HEIGHT, GROUND_Y } from './world.js';

const MATERIAL_TEXTURE = {
  wood: ['#c98f4e', '#a4713a'],
  steel: ['#7d8597', '#5a6270'],
  rubber: ['#e4572e', '#c23c17'],
  glass: ['#bfe9f5', '#7fb8cc'],
  gold: ['#ffd700', '#d9a400'],
  ground: ['#4a5d3a', '#3d4a2f'],
  wall: ['#2c3440', '#232a34'],
  shard: ['#9fd8e8', '#7fb8cc'],
};

function shade(color, amount) {
  const n = parseInt(color.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

export function drawBackground(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  sky.addColorStop(0, '#1b2a4a');
  sky.addColorStop(0.55, '#274b63');
  sky.addColorStop(1, '#3a5f4a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Distant hills and a moon, so the yard reads as a place, not a void.
  ctx.fillStyle = '#1e3a34';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  ctx.quadraticCurveTo(300, 520, 640, GROUND_Y);
  ctx.quadraticCurveTo(980, 560, WORLD_WIDTH, GROUND_Y - 40);
  ctx.lineTo(WORLD_WIDTH, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4f1de';
  ctx.beginPath();
  ctx.arc(1150, 90, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244,241,222,0.25)';
  ctx.beginPath();
  ctx.arc(1150, 90, 42, 0, Math.PI * 2);
  ctx.fill();

  // Grid, faint, for placing precisely.
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= WORLD_WIDTH; x += 64) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, GROUND_Y);
  }
  for (let y = 0; y <= GROUND_Y; y += 64) {
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_WIDTH, y);
  }
  ctx.stroke();
}

export function drawTargetZone(ctx, zone, pulse) {
  const glow = 0.10 + 0.06 * Math.sin(pulse * 3);
  ctx.fillStyle = `rgba(46,204,113,${glow + 0.12})`;
  ctx.strokeStyle = '#2ecc71';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.fillRect(zone.x - zone.w / 2, zone.y - zone.h / 2, zone.w, zone.h);
  ctx.strokeRect(zone.x - zone.w / 2, zone.y - zone.h / 2, zone.w, zone.h);
  ctx.setLineDash([]);
  ctx.fillStyle = '#a9f5c6';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ GOLD ZONE ★', zone.x, zone.y - zone.h / 2 - 12);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(169,245,198,0.8)';
  ctx.fillText('land gold crates here', zone.x, zone.y + zone.h / 2 + 22);
}

export function drawBody(ctx, body) {
  const [base, dark] = MATERIAL_TEXTURE[body.material] || [body.color, shade(body.color, -30)];
  ctx.save();
  ctx.translate(body.x, body.y);
  ctx.rotate(body.angle);
  if (body.kind === 'circle') {
    const r = body.r;
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
    grad.addColorStop(0, shade(base, 40));
    grad.addColorStop(1, dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // A spoke, so rolling reads on screen.
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(r * 0.8, 0);
    ctx.stroke();
    if (body.material === 'steel') {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const w = body.hw * 2;
    const h = body.hh * 2;
    ctx.fillStyle = base;
    ctx.fillRect(-body.hw, -body.hh, w, h);
    // Wood grain, glass shine, or gold rivets by material.
    if (body.material === 'wood' || body.material === 'ground') {
      ctx.strokeStyle = dark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-body.hw + 6, 0);
      ctx.lineTo(body.hw - 6, 0);
      ctx.stroke();
    }
    if (body.material === 'glass') {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(-body.hw + 8, -body.hh + 6);
      ctx.lineTo(-body.hw + 26, -body.hh + 6);
      ctx.lineTo(-body.hw + 8, body.hh - 6);
      ctx.closePath();
      ctx.fill();
    }
    if (body.gold) {
      ctx.fillStyle = '#fff3a0';
      ctx.font = 'bold 26px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, 1);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-body.hw, -body.hh, w, h);
  }
  ctx.restore();
}

export function drawGhost(ctx, tool, x, y) {
  if (!tool || !x) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  if (tool === 'ball') {
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tool === 'wheel') {
    ctx.beginPath();
    ctx.arc(x, y, 34, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tool === 'box') {
    ctx.strokeRect(x - 28, y - 28, 56, 56);
  } else if (tool === 'plank') {
    ctx.strokeRect(x - 75, y - 9, 150, 18);
  } else if (tool === 'glass') {
    ctx.strokeRect(x - 45, y - 45, 90, 90);
  } else if (tool === 'bomb') {
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b2a4a';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✹', x, y + 1);
  }
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

export function drawDragLine(ctx, fromX, fromY, toX, toY) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();
  ctx.restore();
}

export function drawScene(ctx, world, view, time) {
  ctx.save();
  if (world.shake > 0.5) {
    const s = world.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawBackground(ctx);
  drawTargetZone(ctx, world.targetZone, time);
  for (const body of world.bodies) {
    if (body.material === 'wall' || body.material === 'ground') continue;
    drawBody(ctx, body);
  }
  // Ground on top of nothing: draw it last among statics so bodies rest on it.
  for (const body of world.bodies) {
    if (body.material === 'ground') drawBody(ctx, body);
  }
  drawParticles(ctx, world.particles);
  if (view.ghostTool) drawGhost(ctx, view.ghostTool, view.mouseX, view.mouseY);
  if (view.dragging) drawDragLine(ctx, view.dragBody.x, view.dragBody.y, view.mouseX, view.mouseY);
  ctx.restore();
}

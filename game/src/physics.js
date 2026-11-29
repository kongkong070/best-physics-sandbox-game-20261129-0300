/* Gravity Yard — a 2D rigid-body physics engine, written from scratch.
   Bodies are circles or oriented boxes. The solver runs fixed substeps:
   integrate gravity, find contacts (circle-circle, circle-box, box-box by
   SAT), then resolve each contact with an impulse plus friction and a
   positional correction so stacks settle instead of sinking. */

export function makeVec(x, y) {
  return { x, y };
}

export function add(a, b) {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a, b) {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(v, s) {
  return { x: v.x * s, y: v.y * s };
}

export function dot(a, b) {
  return a.x * b.x + a.y * b.y;
}

export function length(v) {
  return Math.hypot(v.x, v.y);
}

export function normalize(v) {
  const len = length(v) || 1;
  return { x: v.x / len, y: v.y / len };
}

export function rotate(v, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

/* A body: position, velocity, angle, angular velocity, shape and material.
   Static bodies have invMass 0 and never move. */
let nextBodyId = 1;

export function makeBody(options) {
  const kind = options.kind;
  const body = {
    id: nextBodyId++,
    kind,
    x: options.x,
    y: options.y,
    vx: options.vx || 0,
    vy: options.vy || 0,
    angle: options.angle || 0,
    angVel: options.angVel || 0,
    hw: kind === 'box' ? options.w / 2 : 0,
    hh: kind === 'box' ? options.h / 2 : 0,
    r: kind === 'circle' ? options.r : 0,
    density: options.density || 1,
    restitution: options.restitution ?? 0.2,
    friction: options.friction ?? 0.45,
    material: options.material || 'wood',
    color: options.color || '#c98f4e',
    gold: !!options.gold,
    breakable: !!options.breakable,
    breakAt: options.breakAt || Infinity,
    static: !!options.static,
    scored: false,
    sleepTimer: 0,
  };
  const area = kind === 'circle'
    ? Math.PI * body.r * body.r
    : (body.hw * 2) * (body.hh * 2);
  const mass = body.static ? 0 : area * body.density * 0.01;
  body.mass = mass;
  body.invMass = mass > 0 ? 1 / mass : 0;
  body.inertia = body.static ? 0 : kind === 'circle'
    ? 0.5 * mass * body.r * body.r
    : (mass * ((body.hw * 2) ** 2 + (body.hh * 2) ** 2)) / 12;
  body.invInertia = body.inertia > 0 ? 1 / body.inertia : 0;
  return body;
}

export function bodyCorners(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  const corners = [];
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const lx = sx * body.hw;
    const ly = sy * body.hh;
    corners.push({ x: body.x + lx * c - ly * s, y: body.y + lx * s + ly * c });
  }
  return corners;
}

export function bodyAxes(body) {
  const c = Math.cos(body.angle);
  const s = Math.sin(body.angle);
  return [{ x: c, y: s }, { x: -s, y: c }];
}

/* Project a box onto an axis; returns [min, max]. */
function projectBox(body, axis) {
  let min = Infinity;
  let max = -Infinity;
  for (const corner of bodyCorners(body)) {
    const p = dot(corner, axis);
    if (p < min) min = p;
    if (p > max) max = p;
  }
  return [min, max];
}

/* Project a circle onto an axis; returns [min, max]. */
function projectCircle(body, axis) {
  const center = dot({ x: body.x, y: body.y }, axis);
  return [center - body.r, center + body.r];
}

function overlapOnAxis(a, b, axis) {
  const [aMin, aMax] = a.kind === 'circle' ? projectCircle(a, axis) : projectBox(a, axis);
  const [bMin, bMax] = b.kind === 'circle' ? projectCircle(b, axis) : projectBox(b, axis);
  return Math.min(aMax, bMax) - Math.max(aMin, bMin);
}

/* Find the contacts between two bodies — one contact per pair, at the
   point where the bodies actually touch (see boxBox). */
export function findContacts(a, b) {
  const single = findContact(a, b);
  return single ? [single] : [];
}

export function findContact(a, b) {
  if (a.kind === 'circle' && b.kind === 'circle') {
    return circleCircle(a, b);
  }
  if (a.kind === 'circle' && b.kind === 'box') {
    const hit = circleBox(a, b);
    if (!hit) return null;
    return { nx: -hit.nx, ny: -hit.ny, depth: hit.depth, px: hit.px, py: hit.py };
  }
  if (a.kind === 'box' && b.kind === 'circle') {
    return circleBox(b, a);
  }
  return boxBox(a, b);
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const sum = a.r + b.r;
  if (dist >= sum) return null;
  const nx = dist > 0.001 ? dx / dist : 1;
  const ny = dist > 0.001 ? dy / dist : 0;
  return {
    nx, ny, depth: sum - dist,
    px: a.x + nx * a.r, py: a.y + ny * a.r,
  };
}

function circleBox(circle, box) {
  // Move the circle centre into the box's local frame, clamp to the box,
  // then move the closest point back to world space.
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const cx = Math.max(-box.hw, Math.min(box.hw, lx));
  const cy = Math.max(-box.hh, Math.min(box.hh, ly));
  const wx = box.x + cx * Math.cos(box.angle) - cy * Math.sin(box.angle);
  const wy = box.y + cx * Math.sin(box.angle) + cy * Math.cos(box.angle);
  let nx = circle.x - wx;
  let ny = circle.y - wy;
  let dist = Math.hypot(nx, ny);
  if (dist > circle.r) return null;
  if (dist < 0.001) {
    // Centre inside the box: push out along the smallest penetration axis.
    const px = box.hw - Math.abs(lx);
    const py = box.hh - Math.abs(ly);
    if (px < py) {
      nx = lx >= 0 ? 1 : -1;
      ny = 0;
      const wnx = nx * Math.cos(box.angle);
      const wny = nx * Math.sin(box.angle);
      return { nx: wnx, ny: wny, depth: px + circle.r, px: wx, py: wy };
    }
    nx = 0;
    ny = ly >= 0 ? 1 : -1;
    const wnx = -ny * Math.sin(box.angle);
    const wny = ny * Math.cos(box.angle);
    return { nx: wnx, ny: wny, depth: py + circle.r, px: wx, py: wy };
  }
  nx /= dist;
  ny /= dist;
  return { nx, ny, depth: circle.r - dist, px: wx, py: wy };
}

function boxBox(a, b) {
  const axes = [...bodyAxes(a), ...bodyAxes(b)];
  let minOverlap = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const overlap = overlapOnAxis(a, b, axis);
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      bestAxis = axis;
    }
  }
  // Face the normal from a toward b.
  let nx = bestAxis.x;
  let ny = bestAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // Contact point: the centre of the overlap of the two incident faces.
  // Each body's incident face is the corners nearest the other body along
  // the normal; where their projections on the tangent overlap is where
  // the bodies actually touch, so the push lands under the overlap and a
  // stack stays put instead of spinning off a single corner.
  const tx = -ny;
  const ty = nx;
  const along = (p) => p.x * nx + p.y * ny;
  const across = (p) => p.x * tx + p.y * ty;
  const cornersA = bodyCorners(a);
  const cornersB = bodyCorners(b);
  const maxA = Math.max(...cornersA.map(along));
  const minB = Math.min(...cornersB.map(along));
  const faceA = cornersA.filter((p) => along(p) >= maxA - 2);
  const faceB = cornersB.filter((p) => along(p) <= minB + 2);
  const faceCenter = (face) => ({
    x: face.reduce((s, p) => s + p.x, 0) / face.length,
    y: face.reduce((s, p) => s + p.y, 0) / face.length,
  });
  const centerA = faceCenter(faceA);
  const centerB = faceCenter(faceB);
  const aMin = Math.min(...faceA.map(across));
  const aMax = Math.max(...faceA.map(across));
  const bMin = Math.min(...faceB.map(across));
  const bMax = Math.max(...faceB.map(across));
  const overlapLo = Math.max(aMin, bMin);
  const overlapHi = Math.min(aMax, bMax);
  const tMid = overlapHi >= overlapLo
    ? (overlapLo + overlapHi) / 2
    : (across(centerA) + across(centerB)) / 2;
  const nPos = (along(centerA) + along(centerB)) / 2;
  return {
    nx, ny, depth: minOverlap,
    px: tx * tMid + nx * nPos,
    py: ty * tMid + ny * nPos,
  };
}

/* Velocity of a point on a body (linear + rotational). */
function pointVelocity(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return { x: body.vx - body.angVel * ry, y: body.vy + body.angVel * rx };
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

/* Resolve one contact: push the bodies apart, bounce them, and rub them
   with friction. Returns the normal impulse magnitude (for breakage).
   `share` splits the correction and impulse when a pair has several
   contact points, so two corners do not push twice as hard as one. */
export function resolveContact(a, b, contact, share = 1) {
  const { nx, ny, depth, px, py } = contact;
  const totalInv = a.invMass + b.invMass;
  if (totalInv === 0) return 0;
  // Positional correction: split the overlap by inverse mass.
  const correction = Math.max(depth - 0.5, 0) * 0.8 * share;
  a.x -= nx * correction * (a.invMass / totalInv);
  a.y -= ny * correction * (a.invMass / totalInv);
  b.x += nx * correction * (b.invMass / totalInv);
  b.y += ny * correction * (b.invMass / totalInv);

  const va = pointVelocity(a, px, py);
  const vb = pointVelocity(b, px, py);
  const rvx = vb.x - va.x;
  const rvy = vb.y - va.y;
  const velAlong = rvx * nx + rvy * ny;
  if (velAlong > 0) return 0;

  const restitution = Math.min(a.restitution, b.restitution);
  // Restitution only for real hits: a resting stack must not keep bouncing.
  const bounce = -velAlong > 60 ? restitution : 0;
  const rxA = px - a.x;
  const ryA = py - a.y;
  const rxB = px - b.x;
  const ryB = py - b.y;
  const crossA = rxA * ny - ryA * nx;
  const crossB = rxB * ny - ryB * nx;
  const massSum = totalInv
    + a.invInertia * crossA * crossA
    + b.invInertia * crossB * crossB;
  let impulse = -(1 + bounce) * velAlong / massSum;
  impulse *= share;
  const ix = impulse * nx;
  const iy = impulse * ny;
  applyImpulse(a, -ix, -iy, px, py);
  applyImpulse(b, ix, iy, px, py);

  // Friction along the tangent, from the post-bounce relative velocity.
  const va2 = pointVelocity(a, px, py);
  const vb2 = pointVelocity(b, px, py);
  const tx = -ny;
  const ty = nx;
  const vt = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
  const friction = Math.sqrt(a.friction * b.friction);
  let frictionImpulse = -vt / massSum;
  const maxFriction = impulse * friction;
  frictionImpulse = Math.max(-maxFriction, Math.min(maxFriction, frictionImpulse));
  applyImpulse(a, -frictionImpulse * tx, -frictionImpulse * ty, px, py);
  applyImpulse(b, frictionImpulse * tx, frictionImpulse * ty, px, py);
  return impulse;
}

/* One fixed physics step over every body in the world. */
export function stepWorld(world, dt) {
  const g = world.gravity * world.gravitySign;
  for (const body of world.bodies) {
    if (body.static) continue;
    body.vy += g * dt;
    // Gentle air drag keeps wild spins from lasting forever.
    body.vx *= 0.999;
    body.vy *= 0.999;
    body.angVel *= 0.995;
    body.x += body.vx * dt;
    body.y += body.vy * dt;
    body.angle += body.angVel * dt;
    if (Math.abs(body.vx) < 2 && Math.abs(body.vy) < 2 && Math.abs(body.angVel) < 0.05) {
      body.sleepTimer += dt;
    } else {
      body.sleepTimer = 0;
    }
  }

  const bodies = world.bodies;
  // Several sequential-impulse passes: a plank on three crates (and a
  // tower above it) only converges when every contact in the stack has
  // seen the others' impulses. Odd passes run the pairs in reverse, so
  // the left-to-right order cannot lean the tower one way every pass.
  for (let iter = 0; iter < 6; iter++) {
    const forward = iter % 2 === 0;
    const iStart = forward ? 0 : bodies.length - 1;
    const iEnd = forward ? bodies.length : -1;
    const iStep = forward ? 1 : -1;
    for (let i = iStart; i !== iEnd; i += iStep) {
      const jStart = forward ? i + 1 : i - 1;
      const jEnd = forward ? bodies.length : -1;
      const jStep = forward ? 1 : -1;
      for (let j = jStart; j !== jEnd; j += jStep) {
        const a = bodies[i];
        const b = bodies[j];
        if (a.static && b.static) continue;
        // Broad phase: bounding circles.
        const ar = a.kind === 'circle' ? a.r : Math.hypot(a.hw, a.hh);
        const br = b.kind === 'circle' ? b.r : Math.hypot(b.hw, b.hh);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx * dx + dy * dy > (ar + br) * (ar + br)) continue;
        const contacts = findContacts(a, b);
        const share = contacts.length > 0 ? 1 / contacts.length : 1;
        for (const contact of contacts) {
          const impulse = resolveContact(a, b, contact, share);
          if (iter === 0) world.onImpact?.(a, b, impulse, contact);
        }
      }
    }
  }
}

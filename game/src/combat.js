// combat.js — cannons, the firing arc drawn on the water, and floating cargo.
// The arc is the shot's promise: a dashed curve from the ship to where the balls will fly.

export const CANNON_RANGE = 340;
export const BALL_SPEED = 520;

/** Make a cannonball. `vx, vy` is its velocity in world units per second. */
export function makeBall(x, y, vx, vy, friendly) {
  return { x, y, vx, vy, friendly, life: 1.6, splash: 0 };
}

/** Fire a broadside of three balls from `ship` toward the aim point. */
export function fireBroadside(ship, aimX, aimY) {
  const balls = [];
  const base = Math.atan2(aimY - ship.y, aimX - ship.x);
  for (let i = -1; i <= 1; i++) {
    const a = base + i * 0.07;
    const ox = ship.x + Math.cos(ship.heading) * 30;
    const oy = ship.y + Math.sin(ship.heading) * 30;
    balls.push(makeBall(
      ox + Math.cos(a) * 10,
      oy + Math.sin(a) * 10,
      Math.cos(a) * BALL_SPEED,
      Math.sin(a) * BALL_SPEED,
      ship.kind === 'player',
    ));
  }
  ship.fireCooldown = 0.9;
  ship.powder = Math.max(0, ship.powder - 1);
  return balls;
}

/** Step all balls; returns events: {hits: [{x, y, friendly}], splashes: [{x, y}]}. */
export function stepBalls(balls, ships, dt) {
  const events = { hits: [], splashes: [] };
  for (const b of balls) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    for (const s of ships) {
      if (s.sunk) continue;
      if (s.kind === 'player' && b.friendly) continue;
      if (s.kind === 'enemy' && !b.friendly) continue;
      const dx = b.x - s.x;
      const dy = b.y - s.y;
      // Elliptical hit test matching the hull shape.
      const hx = dx * Math.cos(-s.heading) - dy * Math.sin(-s.heading);
      const hy = dx * Math.sin(-s.heading) + dy * Math.cos(-s.heading);
      if ((hx / 52) * (hx / 52) + (hy / 18) * (hy / 18) < 1) {
        b.life = 0;
        events.hits.push({ x: b.x, y: b.y, friendly: b.friendly });
      }
    }
    if (b.life <= 0 && b.splash === 0 && events.hits.every((h) => h.x !== b.x || h.y !== b.y)) {
      b.splash = 0.4;
      events.splashes.push({ x: b.x, y: b.y });
    }
  }
  return events;
}

/** Draw the cannon arc: a dashed curve on the water from the ship toward the aim. */
export function drawCannonArc(ctx, ship, aimX, aimY, t) {
  const dx = aimX - ship.x;
  const dy = aimY - ship.y;
  const dist = Math.hypot(dx, dy);
  const aimAngle = Math.atan2(dy, dx);
  const range = Math.min(dist, CANNON_RANGE);
  const ex = ship.x + Math.cos(aimAngle) * range;
  const ey = ship.y + Math.sin(aimAngle) * range;
  // A gentle arc bulging sideways from the line of fire, like a shell's path.
  const midX = (ship.x + ex) / 2 - Math.sin(aimAngle) * 26;
  const midY = (ship.y + ey) / 2 + Math.cos(aimAngle) * 26;

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 214, 120, 0.9)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -t * 30;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.quadraticCurveTo(midX, midY, ex, ey);
  ctx.stroke();
  ctx.setLineDash([]);

  // Range ring at the arc's end and a splash marker where balls will land.
  ctx.strokeStyle = 'rgba(255, 214, 120, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ex, ey, 26 + Math.sin(t * 4) * 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 214, 120, 0.9)';
  ctx.beginPath();
  ctx.arc(ex, ey, 4, 0, Math.PI * 2);
  ctx.fill();

  // Small range ticks along the arc.
  ctx.fillStyle = 'rgba(255, 214, 120, 0.6)';
  for (let i = 1; i <= 3; i++) {
    const u = i / 4;
    const px = (1 - u) * (1 - u) * ship.x + 2 * (1 - u) * u * midX + u * u * ex;
    const py = (1 - u) * (1 - u) * ship.y + 2 * (1 - u) * u * midY + u * u * ey;
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Draw the cannonballs and their splashes. */
export function drawBalls(ctx, balls) {
  for (const b of balls) {
    if (b.life > 0) {
      ctx.fillStyle = '#1a1a1a';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 200, 100, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
      ctx.stroke();
    } else if (b.splash > 0) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${b.splash * 1.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, (0.4 - b.splash) * 60 + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// ---------------------------------------------------------------- cargo

const CARGO_KINDS = [
  { kind: 'gold', label: 'Gold', colour: '#ffd94d' },
  { kind: 'rum', label: 'Rum', colour: '#c98a3d' },
  { kind: 'powder', label: 'Powder', colour: '#8a8f96' },
  { kind: 'crew', label: 'Sailors', colour: '#7ec8e3' },
];

/** Make a drifting cargo barrel at a free spot. */
export function makeBarrel(x, y, kindIdx) {
  const k = CARGO_KINDS[kindIdx % CARGO_KINDS.length];
  return { x, y, kind: k.kind, label: k.label, colour: k.colour, bob: Math.random() * Math.PI * 2, taken: false };
}

/** Draw a floating barrel with a bobbing motion and a label. */
export function drawBarrel(ctx, b, t) {
  const bobY = Math.sin(t * 1.6 + b.bob) * 3;
  ctx.save();
  ctx.translate(b.x, b.y + bobY);
  // Water ring around it.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 6, 16, 6, 0, 0, Math.PI * 2);
  ctx.stroke();
  // The barrel.
  ctx.fillStyle = '#7a5230';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = b.colour;
  ctx.beginPath();
  ctx.ellipse(0, -4, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a2f1c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 11, 13, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(b.label, 0, -20);
  ctx.restore();
}

// ships.js — the ships: hull, sails, flag, wake, and how wind and helm move them.
// Player and enemy share one drawing routine; only colours and names differ.

/** Make a fresh ship. `kind` is 'player' or 'enemy'. */
export function makeShip(kind, x, y, heading) {
  return {
    kind,
    x, y,
    heading,          // radians, 0 = east
    speed: 0,         // knots of way, 0..maxSpeed
    sails: 2,         // 0 furled .. 3 full
    hull: kind === 'enemy' ? 120 : 100,
    maxHull: kind === 'enemy' ? 120 : 100,
    crew: kind === 'enemy' ? 14 : 12,
    powder: 30,
    turn: 0,          // -1 port, 0 straight, 1 starboard (set by input / AI)
    sailTimer: 0,
    fireCooldown: 0,
    smoke: 0,         // seconds of damage smoke left
    sunk: false,
    sinkT: 0,
  };
}

/** Top speed in world units per second, shaped by sails, wind and cargo weight. */
export function shipMaxSpeed(ship, wind, cargoWeight) {
  const windA = Math.abs(((ship.heading - wind.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  // Running with the wind is fast; beating into it is slow.
  const windFactor = 0.45 + 0.55 * (1 - windA / Math.PI);
  const sailFactor = [0, 0.45, 0.75, 1][ship.sails];
  const loadFactor = Math.max(0.55, 1 - cargoWeight * 0.02);
  return 150 * windFactor * sailFactor * loadFactor * (0.7 + wind.strength * 0.6);
}

/** Advance a ship one step. Returns false when it ran aground (speed killed). */
export function stepShip(ship, wind, cargoWeight, dt, onLand) {
  const max = shipMaxSpeed(ship, wind, cargoWeight);
  const target = max;
  ship.speed += (target - ship.speed) * Math.min(1, dt * 0.8);
  // Turn rate grows with way on, and falls off when becalmed.
  const turnRate = 0.9 * Math.min(1, ship.speed / 60 + 0.15);
  ship.heading += ship.turn * turnRate * dt;
  const nx = ship.x + Math.cos(ship.heading) * ship.speed * dt;
  const ny = ship.y + Math.sin(ship.heading) * ship.speed * dt;
  if (onLand(nx, ny)) {
    ship.speed *= 0.2;
    return false;
  }
  ship.x = nx;
  ship.y = ny;
  ship.fireCooldown = Math.max(0, ship.fireCooldown - dt);
  ship.smoke = Math.max(0, ship.smoke - dt);
  if (ship.sunk) ship.sinkT += dt;
  return true;
}

function drawSail(ctx, x, y, w, h, colour, billow) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + h / 2);
  ctx.quadraticCurveTo(x - w / 2 + billow, y, x - w / 2, y - h / 2);
  ctx.quadraticCurveTo(x, y - h / 2 - billow * 0.4, x + w / 2, y - h / 2);
  ctx.quadraticCurveTo(x + w / 2 - billow, y, x + w / 2, y + h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawWake(ctx, ship, t) {
  const back = ship.heading + Math.PI;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const d = 34 + i * 16 + Math.sin(t * 2 + i) * 3;
    const spread = (i - 1) * 10;
    const wx = ship.x + Math.cos(back) * d + Math.cos(ship.heading + Math.PI / 2) * spread;
    const wy = ship.y + Math.sin(back) * d + Math.sin(ship.heading + Math.PI / 2) * spread;
    ctx.beginPath();
    ctx.arc(wx, wy, 5 + i * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** Draw a ship at its world position. `t` is seconds; `aim` is an optional world aim point. */
export function drawShip(ctx, ship, t, aim) {
  if (ship.sunk) {
    // Going down: hull tilts and slips under, bubbles rising.
    const sink = Math.min(1, ship.sinkT / 2.5);
    ctx.save();
    ctx.translate(ship.x, ship.y);
    ctx.rotate(ship.heading);
    ctx.globalAlpha = 1 - sink * 0.8;
    ctx.rotate(sink * 0.5);
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 46, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 4; i++) {
      const bx = ship.x + Math.sin(t * 2 + i * 1.7) * 20;
      const by = ship.y - sink * 30 - i * 8;
      ctx.beginPath();
      ctx.arc(bx, by, 3 + (i % 2), 0, Math.PI * 2);
      ctx.stroke();
    }
    return;
  }

  drawWake(ctx, ship, t);

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.heading);

  const isPlayer = ship.kind === 'player';
  const hullColour = isPlayer ? '#2b1d12' : '#3d1a1a';
  const trimColour = isPlayer ? '#c9a227' : '#8c2f2f';
  const sailColour = isPlayer ? '#f2e8c9' : '#c94f43';

  // Hull: a long pointed shape with a gold trim stripe.
  ctx.fillStyle = hullColour;
  ctx.beginPath();
  ctx.moveTo(52, 0);
  ctx.quadraticCurveTo(30, -16, -30, -14);
  ctx.quadraticCurveTo(-48, -8, -48, 0);
  ctx.quadraticCurveTo(-48, 8, -30, 14);
  ctx.quadraticCurveTo(30, 16, 52, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = trimColour;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Deck planks.
  ctx.strokeStyle = 'rgba(201, 162, 39, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-38, -8);
  ctx.lineTo(38, -8);
  ctx.moveTo(-38, 8);
  ctx.lineTo(38, 8);
  ctx.stroke();
  // Stern castle and bow.
  ctx.fillStyle = '#4a2f1c';
  ctx.fillRect(-48, -11, 12, 22);
  ctx.fillStyle = trimColour;
  ctx.beginPath();
  ctx.moveTo(52, 0);
  ctx.lineTo(60, -5);
  ctx.lineTo(60, 5);
  ctx.closePath();
  ctx.fill();

  // Masts and sails, billowing with the wind.
  const billow = 6 + Math.sin(t * 2.2) * 2;
  const sailH = ship.sails === 0 ? 0 : 26 + ship.sails * 8;
  if (sailH > 0) {
    // Main mast.
    ctx.strokeStyle = '#5c3a1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(6, -14);
    ctx.lineTo(6, 14);
    ctx.stroke();
    drawSail(ctx, 6, 0, 34, sailH, sailColour, billow);
    // Fore mast.
    ctx.beginPath();
    ctx.moveTo(34, -12);
    ctx.lineTo(34, 12);
    ctx.stroke();
    drawSail(ctx, 34, 0, 26, sailH * 0.8, sailColour, billow * 0.8);
  } else {
    ctx.strokeStyle = '#5c3a1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(6, -14);
    ctx.lineTo(6, 14);
    ctx.moveTo(34, -12);
    ctx.lineTo(34, 12);
    ctx.stroke();
  }

  // Skull-and-crossbones on the player sail, red pennant on the enemy.
  if (isPlayer && sailH > 0) {
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(6, -2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(1, 3, 3, 3);
    ctx.fillRect(8, 3, 3, 3);
  }

  // Flag at the stern.
  ctx.strokeStyle = '#5c3a1e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-44, -10);
  ctx.lineTo(-44, -26);
  ctx.stroke();
  ctx.fillStyle = isPlayer ? '#111' : '#c94f43';
  ctx.beginPath();
  ctx.moveTo(-44, -26);
  ctx.lineTo(-28, -22);
  ctx.lineTo(-44, -18);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Damage smoke curling from a hit ship.
  if (ship.smoke > 0) {
    for (let i = 0; i < 5; i++) {
      const a = Math.sin(t * 3 + i * 2.1) * 8;
      ctx.fillStyle = `rgba(80, 80, 80, ${0.5 - i * 0.08})`;
      ctx.beginPath();
      ctx.arc(ship.x + a - 10, ship.y - 14 - i * 9 - Math.sin(t + i) * 2, 7 + i * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Name tag above the ship.
  ctx.fillStyle = isPlayer ? '#ffe9a8' : '#ffb0a0';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(isPlayer ? 'BLACKTIDE' : 'RED REAPER', ship.x, ship.y - 46);
}

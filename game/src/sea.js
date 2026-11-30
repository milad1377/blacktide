// sea.js — the charted sea: water, swell, chart grid, compass rose, islands and wind.
// Everything here is drawn fresh each frame from the world state; no images, no network.

export const WORLD_W = 3200;
export const WORLD_H = 2400;

// Fixed islands: {x, y, r, name}. Rocks are smaller hazards.
export const ISLANDS = [
  { x: 520, y: 480, r: 130, name: 'Tortuga Cay' },
  { x: 2650, y: 620, r: 150, name: "Dead Man's Rock" },
  { x: 2350, y: 1980, r: 170, name: 'Rumrunner Isle' },
  { x: 640, y: 1990, r: 110, name: 'Gull Roost' },
  { x: 1620, y: 1180, r: 90, name: 'Skull Shoal' },
];

export const ROCKS = [
  { x: 1150, y: 900, r: 26 },
  { x: 2050, y: 1450, r: 30 },
  { x: 900, y: 1500, r: 22 },
  { x: 2850, y: 1750, r: 28 },
];

// A tiny deterministic hash so the sea's decoration never flickers between frames.
export function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function drawCompassRose(ctx, cx, cy, r, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = '#e8d9a8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const len = i % 4 === 0 ? r : i % 2 === 0 ? r * 0.72 : r * 0.45;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = '#e8d9a8';
  ctx.font = `bold ${Math.round(r * 0.34)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -r - 14);
  ctx.restore();
}

function drawIsland(ctx, isl, t) {
  ctx.save();
  ctx.translate(isl.x, isl.y);
  // Sand ring and grass top.
  ctx.fillStyle = '#c9a86a';
  ctx.beginPath();
  ctx.ellipse(0, 0, isl.r, isl.r * 0.72, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4d7a45';
  ctx.beginPath();
  ctx.ellipse(-isl.r * 0.08, -isl.r * 0.08, isl.r * 0.72, isl.r * 0.5, 0.3, 0, Math.PI * 2);
  ctx.fill();
  // Palm trees: a trunk line and a few fronds.
  const palms = 3 + Math.floor(hash2(isl.x, isl.y) * 3);
  for (let i = 0; i < palms; i++) {
    const px = (hash2(isl.x + i * 31, isl.y) - 0.5) * isl.r * 1.1;
    const py = (hash2(isl.x, isl.y + i * 47) - 0.5) * isl.r * 0.7;
    ctx.strokeStyle = '#6b4a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 6, py - 16);
    ctx.stroke();
    ctx.strokeStyle = '#2f6b2f';
    ctx.lineWidth = 2;
    for (let f = 0; f < 5; f++) {
      const a = -Math.PI / 2 + (f - 2) * 0.5;
      ctx.beginPath();
      ctx.moveTo(px + 6, py - 16);
      ctx.quadraticCurveTo(
        px + 6 + Math.cos(a) * 12, py - 16 + Math.sin(a) * 8,
        px + 6 + Math.cos(a) * 20, py - 16 + Math.sin(a) * 14,
      );
      ctx.stroke();
    }
  }
  // Chart label.
  ctx.fillStyle = 'rgba(232, 217, 168, 0.9)';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(isl.name, 0, isl.r * 0.78 + 12);
  ctx.restore();
}

/** Draw the whole sea inside the camera view. `cam` is {x, y, w, h} in world coords. */
export function drawSea(ctx, cam, t, wind) {
  // Deep water with a slow vertical gradient.
  const g = ctx.createLinearGradient(0, cam.y, 0, cam.y + cam.h);
  g.addColorStop(0, '#0e4a6b');
  g.addColorStop(0.5, '#0d3f5e');
  g.addColorStop(1, '#0a3250');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x, cam.y, cam.w, cam.h);

  // Faint chart grid.
  ctx.strokeStyle = 'rgba(232, 217, 168, 0.07)';
  ctx.lineWidth = 1;
  const grid = 200;
  const x0 = Math.floor(cam.x / grid) * grid;
  const y0 = Math.floor(cam.y / grid) * grid;
  ctx.beginPath();
  for (let x = x0; x <= cam.x + cam.w; x += grid) {
    ctx.moveTo(x, cam.y);
    ctx.lineTo(x, cam.y + cam.h);
  }
  for (let y = y0; y <= cam.y + cam.h; y += grid) {
    ctx.moveTo(cam.x, y);
    ctx.lineTo(cam.x + cam.w, y);
  }
  ctx.stroke();

  // Dotted trade route across the chart.
  ctx.strokeStyle = 'rgba(232, 217, 168, 0.35)';
  ctx.setLineDash([2, 10]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(300, 300);
  ctx.bezierCurveTo(1100, 700, 2100, 500, 2900, 900);
  ctx.bezierCurveTo(3000, 1300, 2200, 1900, 1500, 2100);
  ctx.stroke();
  ctx.setLineDash([]);

  // Depth soundings scattered on the chart.
  ctx.fillStyle = 'rgba(232, 217, 168, 0.35)';
  ctx.font = '12px Georgia, serif';
  ctx.textAlign = 'left';
  for (let i = 0; i < 24; i++) {
    const dx = 200 + hash2(i, 7) * (WORLD_W - 400);
    const dy = 200 + hash2(3, i) * (WORLD_H - 400);
    if (dx < cam.x - 40 || dx > cam.x + cam.w + 40 || dy < cam.y - 40 || dy > cam.y + cam.h + 40) continue;
    ctx.fillText(String(12 + Math.floor(hash2(i, i) * 30)), dx, dy);
  }

  // Animated swell: short arcs drifting with the wind.
  ctx.strokeStyle = 'rgba(180, 220, 240, 0.16)';
  ctx.lineWidth = 2;
  const step = 130;
  const sx0 = Math.floor(cam.x / step) * step;
  const sy0 = Math.floor(cam.y / step) * step;
  for (let x = sx0; x <= cam.x + cam.w + step; x += step) {
    for (let y = sy0; y <= cam.y + cam.h + step; y += step) {
      const ph = hash2(x, y) * Math.PI * 2;
      const bob = Math.sin(t * 0.9 + ph) * 6;
      const wx = x + Math.cos(wind.angle) * bob;
      const wy = y + Math.sin(wind.angle) * bob;
      ctx.beginPath();
      ctx.arc(wx, wy, 14 + hash2(x, y) * 10, ph, ph + Math.PI * 0.9);
      ctx.stroke();
    }
  }

  // Compass rose fixed to the chart's corner.
  drawCompassRose(ctx, 210, 210, 46, t);

  for (const isl of ISLANDS) drawIsland(ctx, isl, t);

  // Rocks poke out of the water.
  for (const r of ROCKS) {
    ctx.fillStyle = '#5c5c58';
    ctx.beginPath();
    ctx.moveTo(r.x - r.r, r.y + r.r * 0.4);
    ctx.lineTo(r.x - r.r * 0.3, r.y - r.r);
    ctx.lineTo(r.x + r.r * 0.5, r.y - r.r * 0.6);
    ctx.lineTo(r.x + r.r, r.y + r.r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y + r.r * 0.45, r.r * 1.1, r.r * 0.25, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

/** True when a world point is on land (island or rock) — ships and barrels stay clear. */
export function onLand(x, y) {
  for (const isl of ISLANDS) {
    const dx = (x - isl.x) / isl.r;
    const dy = (y - isl.y) / (isl.r * 0.72);
    if (dx * dx + dy * dy < 1) return true;
  }
  for (const r of ROCKS) {
    const dx = x - r.x;
    const dy = y - r.y;
    if (dx * dx + dy * dy < r.r * r.r) return true;
  }
  return false;
}

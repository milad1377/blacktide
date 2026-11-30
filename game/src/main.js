// main.js — Blacktide, Captain's Gambit: game loop, input, enemy AI, cargo and scenes.
// A pirate ship under sail on a charted sea. Wind shapes your speed, cargo trades
// against it, and the cannon arc on the water shows exactly where your shot will fly.

import { WORLD_W, WORLD_H, drawSea, onLand } from './sea.js';
import { makeShip, stepShip, drawShip } from './ships.js';
import { CANNON_RANGE, fireBroadside, stepBalls, drawCannonArc, drawBalls, makeBarrel, drawBarrel } from './combat.js';
import { PANEL_W, drawPanel, drawOverlay } from './hud.js';
import { ensureAudio, toggleMute, playCannon, playPickup, playHit, playSink } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const VIEW_W = 1280;
const VIEW_H = 800;

let W = VIEW_W;
let H = VIEW_H;
let scale = 1;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  scale = Math.min(W / VIEW_W, H / VIEW_H);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- state

function freshState() {
  return {
    mode: 'title', // title | playing | over
    t: 0,
    player: makeShip('player', 1500, 1200, -0.4),
    enemy: makeShip('enemy', 2100, 800, 2.6),
    balls: [],
    barrels: [],
    gold: 20,
    rum: 2,
    cargo: 0,
    cargoWeight: 0,
    score: 0,
    sinks: 0,
    wave: 1,
    wind: { angle: -0.8, strength: 0.8 },
    windTarget: -0.8,
    message: '',
    messageT: 0,
    enemyRespawn: 0,
    combatFireIn: 0, // screenshot scenes: seconds until the staged broadside fires
    aim: { x: 1900, y: 900, hasMouse: false },
    keys: {},
  };
}

let s = freshState();

function say(text) {
  s.message = text;
  s.messageT = 6;
  statusEl.textContent = text;
}

function spawnBarrel() {
  for (let tries = 0; tries < 20; tries++) {
    const x = 200 + Math.random() * (WORLD_W - 400);
    const y = 200 + Math.random() * (WORLD_H - 400);
    if (onLand(x, y)) continue;
    if (Math.hypot(x - s.player.x, y - s.player.y) < 220) continue;
    s.barrels.push(makeBarrel(x, y, Math.floor(Math.random() * 4)));
    return;
  }
}

function startGame() {
  const keep = s.mode === 'title' ? s : null;
  s = freshState();
  s.mode = 'playing';
  for (let i = 0; i < 6; i++) spawnBarrel();
  say('Set sail! Gather cargo, mind the wind, and sink the Red Reaper.');
  if (keep) void keep;
}

function gameOver() {
  s.mode = 'over';
  say(`The Blacktide is lost. Score ${s.score}.`);
}

// ---------------------------------------------------------------- scenes (for screenshots; ?scene=title|sail|combat|treasure)

function applyScene(name) {
  startGame();
  if (name === 'title') {
    s.mode = 'title';
    s.player.x = 1400; s.player.y = 1150; s.player.heading = -0.5; s.player.sails = 3; s.player.speed = 90;
    s.enemy.x = 1750; s.enemy.y = 1080; s.enemy.heading = 2.7; s.enemy.speed = 70;
    s.aim = { x: 1750, y: 1080, hasMouse: false };
  } else if (name === 'sail') {
    s.player.x = 1200; s.player.y = 1300; s.player.heading = 0.35; s.player.sails = 3; s.player.speed = 110;
    s.enemy.x = 1650; s.enemy.y = 1000; s.enemy.heading = 2.9; s.enemy.speed = 80;
    s.barrels = [makeBarrel(1500, 1450, 0), makeBarrel(1620, 1050, 1), makeBarrel(1080, 1000, 3)];
    s.gold = 85; s.rum = 4; s.cargo = 6; s.cargoWeight = 9; s.score = 240;
    s.aim = { x: 1650, y: 1000, hasMouse: false };
    say('Wind from the north-east — running with it, full sails!');
  } else if (name === 'combat') {
    s.player.x = 1100; s.player.y = 1500; s.player.heading = 0.5; s.player.sails = 2; s.player.speed = 80;
    s.player.hull = 72; s.player.powder = 18;
    s.enemy.x = 1450; s.enemy.y = 1250; s.enemy.heading = 2.8; s.enemy.speed = 70;
    s.enemy.hull = 55; s.enemy.smoke = 2.5;
    s.combatFireIn = 1.1; // the broadside fires shortly before the screenshot
    s.barrels = [makeBarrel(900, 1700, 0)];
    s.gold = 140; s.rum = 5; s.cargo = 9; s.cargoWeight = 14; s.score = 610; s.sinks = 1;
    s.aim = { x: 1450, y: 1250, hasMouse: false };
    say('Broadside away! Her hull is cracking — finish her!');
  } else if (name === 'treasure') {
    s.player.x = 1300; s.player.y = 1550; s.player.heading = -0.2; s.player.sails = 3; s.player.speed = 100;
    s.enemy.x = 1750; s.enemy.y = 1300; s.enemy.heading = 2.4; s.enemy.speed = 75;
    s.barrels = [makeBarrel(1400, 1650, 0), makeBarrel(1150, 1680, 1), makeBarrel(1500, 1400, 2)];
    s.gold = 320; s.rum = 9; s.cargo = 14; s.cargoWeight = 22; s.score = 980; s.sinks = 2;
    s.aim = { x: 1750, y: 1300, hasMouse: false };
    say('Hauled 40 gold from the wreck! The Reaper circles on the horizon.');
  }
}

// ---------------------------------------------------------------- input

const keyMap = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'fire',
};

window.addEventListener('keydown', (e) => {
  ensureAudio();
  const k = keyMap[e.code];
  if (k) {
    s.keys[k] = true;
    e.preventDefault();
  }
  if (e.code === 'Enter' && s.mode === 'title') startGame();
  if (e.code === 'KeyR' && (s.mode === 'over' || s.mode === 'playing')) startGame();
  if (e.code === 'KeyM') {
    const m = toggleMute();
    say(m ? 'Sound off.' : 'Sound on.');
  }
});

window.addEventListener('keyup', (e) => {
  const k = keyMap[e.code];
  if (k) s.keys[k] = false;
});

function mouseToWorld(e) {
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) / scale;
  const sy = (e.clientY - rect.top) / scale;
  return { x: sx + cam.x, y: sy + cam.y };
}

canvas.addEventListener('mousemove', (e) => {
  const w = mouseToWorld(e);
  s.aim = { x: w.x, y: w.y, hasMouse: true };
});

canvas.addEventListener('mousedown', (e) => {
  ensureAudio();
  if (s.mode === 'title') { startGame(); return; }
  if (s.mode === 'playing') tryFire();
});

function tryFire() {
  const p = s.player;
  if (p.fireCooldown > 0 || p.powder <= 0) return;
  const dx = s.aim.x - p.x;
  const dy = s.aim.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 40) return;
  const balls = fireBroadside(p, s.aim.x, s.aim.y);
  s.balls.push(...balls);
  playCannon();
}

// ---------------------------------------------------------------- update

let cam = { x: 0, y: 0 };

function update(dt) {
  s.t += dt;
  s.messageT = Math.max(0, s.messageT - dt);

  // The wind veers slowly, never jumping.
  s.wind.angle += (s.windTarget - s.wind.angle) * dt * 0.05;
  if (Math.random() < dt * 0.02) {
    s.windTarget = s.wind.angle + (Math.random() - 0.5) * 1.2;
    s.wind.strength = 0.5 + Math.random() * 0.7;
  }

  // Camera follows the player in every mode, so the title screen shows the ships too.
  // On the title screen the camera sits a little low so the ship clears the title text.
  const viewW = VIEW_W - PANEL_W;
  const titleDrop = s.mode === 'title' ? -200 : 0;
  cam.x = Math.max(0, Math.min(WORLD_W - viewW, s.player.x - viewW / 2));
  cam.y = Math.max(0, Math.min(WORLD_H - VIEW_H, s.player.y - VIEW_H / 2 + titleDrop));

  if (s.mode !== 'playing') return;

  // Staged broadside for the combat screenshot: fire shortly after the scene opens.
  if (s.combatFireIn > 0) {
    s.combatFireIn -= dt;
    if (s.combatFireIn <= 0) {
      s.balls.push(...fireBroadside(s.player, s.enemy.x, s.enemy.y));
      playCannon();
      const a = Math.atan2(s.player.y - s.enemy.y, s.player.x - s.enemy.x);
      s.balls.push({ x: s.enemy.x, y: s.enemy.y, vx: Math.cos(a) * 420, vy: Math.sin(a) * 420, friendly: false, life: 1.6, splash: 0 });
    }
  }

  const p = s.player;

  // Helm and sails.
  p.turn = (s.keys.left ? -1 : 0) + (s.keys.right ? 1 : 0);
  if (s.keys.up && p.sails < 3) { p.sails++; s.keys.up = false; }
  if (s.keys.down && p.sails > 0) { p.sails--; s.keys.down = false; }
  if (s.keys.fire) tryFire();

  stepShip(p, s.wind, s.cargoWeight, dt, onLand);
  p.x = Math.max(80, Math.min(WORLD_W - 80, p.x));
  p.y = Math.max(80, Math.min(WORLD_H - 80, p.y));

  // Enemy AI: close to cannon range, hold it, and fire.
  const e = s.enemy;
  if (!e.sunk) {
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    let diff = want - e.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    e.turn = dist > 320 ? Math.sign(diff) * 0.8 : Math.sign(diff) * 0.4;
    e.sails = dist > 420 ? 3 : 2;
    stepShip(e, s.wind, 0, dt, onLand);
    e.x = Math.max(80, Math.min(WORLD_W - 80, e.x));
    e.y = Math.max(80, Math.min(WORLD_H - 80, e.y));
    if (dist < CANNON_RANGE && e.fireCooldown <= 0 && e.powder > 0) {
      const spread = (Math.random() - 0.5) * 0.3;
      const a = Math.atan2(p.y - e.y, p.x - e.x) + spread;
      s.balls.push(...fireBroadside(e, e.x + Math.cos(a) * 300, e.y + Math.sin(a) * 300));
      playCannon();
    }
    // Keep the ships from overlapping.
    if (dist < 110) {
      const push = (110 - dist) / 2;
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      p.x += nx * push; p.y += ny * push;
      e.x -= nx * push; e.y -= ny * push;
    }
  } else if (s.enemyRespawn > 0) {
    s.enemyRespawn -= dt;
    if (s.enemyRespawn <= 0) {
      s.wave++;
      s.enemy = makeShip('enemy', 400 + Math.random() * 2400, 400 + Math.random() * 1600, Math.random() * Math.PI * 2);
      s.enemy.maxHull = 120 + (s.wave - 1) * 25;
      s.enemy.hull = s.enemy.maxHull;
      say(`Wave ${s.wave}: a stronger Reaper sails in from the horizon!`);
    }
  }

  // Cannonballs.
  const events = stepBalls(s.balls, [p, e], dt);
  for (const h of events.hits) {
    playHit();
    if (h.friendly) {
      e.hull -= 12;
      e.smoke = 2;
      s.score += 15;
      if (e.hull <= 0 && !e.sunk) {
        e.sunk = true;
        s.enemyRespawn = 4;
        s.sinks++;
        const prize = 60 + s.wave * 20;
        s.gold += prize;
        s.score += 100;
        playSink();
        say(`The Red Reaper goes down! +${prize} gold salvaged from the wreck.`);
      }
    } else {
      p.hull -= 9;
      p.smoke = 1.5;
      p.crew = Math.max(0, p.crew - (Math.random() < 0.3 ? 1 : 0));
      if (p.hull <= 0 || p.crew <= 0) gameOver();
    }
  }
  for (const b of s.balls) if (b.splash > 0) b.splash = Math.max(0, b.splash - dt);
  s.balls = s.balls.filter((b) => b.life > 0 || b.splash > 0);

  // Cargo pickup.
  for (const b of s.barrels) {
    if (b.taken) continue;
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d < 55) {
      b.taken = true;
      playPickup();
      if (b.kind === 'gold') { s.gold += 25; s.score += 25; say('Hauled 25 gold aboard!'); }
      else if (b.kind === 'rum') { s.rum += 1; s.score += 10; say('Rum for the crew — morale up!'); }
      else if (b.kind === 'powder') { p.powder += 8; s.score += 10; say('Powder kegs aboard — cannons ready.'); }
      else { p.crew = Math.min(20, p.crew + 2); s.score += 15; say('Two sailors rescued from the sea!'); }
      s.cargo += 1;
      s.cargoWeight += 1;
    }
  }
  s.barrels = s.barrels.filter((b) => !b.taken);
  while (s.barrels.length < 6) spawnBarrel();
}

// ---------------------------------------------------------------- render

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  // Sea and ships live in world space; the panel is screen space.
  ctx.translate(-cam.x, -cam.y);
  const view = { x: cam.x, y: cam.y, w: VIEW_W - PANEL_W, h: VIEW_H };
  drawSea(ctx, view, s.t, s.wind);

  // Cargo barrels under the ships.
  for (const b of s.barrels) drawBarrel(ctx, b, s.t);

  // Cannon arc on the water, then the balls, then the ships.
  if (s.mode === 'playing') drawCannonArc(ctx, s.player, s.aim.x, s.aim.y, s.t);
  drawBalls(ctx, s.balls);
  drawShip(ctx, s.enemy, s.t);
  drawShip(ctx, s.player, s.t);
  ctx.restore();

  drawPanel(ctx, VIEW_W, VIEW_H, s);
  if (s.mode === 'title') drawOverlay(ctx, VIEW_W, VIEW_H, 'title', s);
  if (s.mode === 'over') drawOverlay(ctx, VIEW_W, VIEW_H, 'over', s);
}

// ---------------------------------------------------------------- loop

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// A screenshot scene from the URL, e.g. game/index.html?scene=combat.
const scene = new URLSearchParams(window.location.search).get('scene');
if (scene) applyScene(scene);
else {
  // Title screen shows the sea alive behind it.
  s.player.speed = 60;
  s.enemy.speed = 50;
}

requestAnimationFrame(frame);

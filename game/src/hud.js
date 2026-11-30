// hud.js — the captain's panel: crew and cargo, hull, wind and score,
// plus the title and game-over screens. Drawn in screen space, on the right.

export const PANEL_W = 264;

function bar(ctx, x, y, w, h, frac, colour, bg) {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = colour;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function windName(angle) {
  const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
  const idx = Math.round((((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4))) % 8;
  return names[idx];
}

/** Draw the right-hand crew and cargo panel. `s` is the game state. */
export function drawPanel(ctx, W, H, s) {
  const x = W - PANEL_W;
  ctx.save();
  // Parchment panel.
  ctx.fillStyle = 'rgba(24, 18, 10, 0.88)';
  ctx.fillRect(x, 0, PANEL_W, H);
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, H);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(201, 162, 39, 0.4)';
  ctx.strokeRect(x + 8, 8, PANEL_W - 16, H - 16);

  const px = x + 24;
  let y = 42;
  ctx.fillStyle = '#e8d9a8';
  ctx.font = 'bold 19px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText("CAPTAIN'S LOG", px, y);
  y += 10;
  ctx.strokeStyle = '#c9a227';
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(x + PANEL_W - 24, y);
  ctx.stroke();
  y += 30;

  const p = s.player;
  const row = (label, value) => {
    ctx.fillStyle = '#cbb98a';
    ctx.font = '15px Georgia, serif';
    ctx.fillText(label, px, y);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(value), x + PANEL_W - 24, y);
    ctx.textAlign = 'left';
    y += 28;
  };

  ctx.fillStyle = '#cbb98a';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('HULL', px, y);
  bar(ctx, px + 60, y - 12, 130, 14, p.hull / p.maxHull, p.hull > 50 ? '#5da85d' : p.hull > 25 ? '#d8a03c' : '#c94f43', '#33241a');
  y += 30;
  row('Crew', `${p.crew} sailors`);
  row('Gold', `${s.gold} doubloons`);
  row('Rum', `${s.rum} barrels`);
  row('Powder', `${p.powder} kegs`);
  row('Cargo', `${s.cargo} chests (${s.cargoWeight} t)`);
  row('Sails', ['Furled', 'Slow', 'Half', 'Full'][p.sails]);
  row('Wind', `${windName(s.wind.angle)} · ${s.wind.strength.toFixed(1)} kn`);
  row('Wave', String(s.wave));
  row('Ships sunk', String(s.sinks));
  row('Score', String(s.score));

  y += 12;
  ctx.strokeStyle = '#c9a227';
  ctx.beginPath();
  ctx.moveTo(px, y);
  ctx.lineTo(x + PANEL_W - 24, y);
  ctx.stroke();
  y += 26;

  // Wind compass rose, small.
  const cx = px + 26;
  const cy = y + 22;
  ctx.strokeStyle = '#e8d9a8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8d9a8';
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(s.wind.angle) * 26, cy + Math.sin(s.wind.angle) * 26);
  ctx.lineTo(cx + Math.cos(s.wind.angle + 2.6) * 10, cy + Math.sin(s.wind.angle + 2.6) * 10);
  ctx.lineTo(cx + Math.cos(s.wind.angle - 2.6) * 10, cy + Math.sin(s.wind.angle - 2.6) * 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#cbb98a';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('Wind fills your sails —', px + 58, y + 10);
  ctx.fillText('sail with it to go fast,', px + 58, y + 28);
  ctx.fillText('heavy cargo slows you.', px + 58, y + 46);

  y += 84;
  ctx.fillStyle = '#cbb98a';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('WASD / arrows — helm & sails', px, y);
  y += 20;
  ctx.fillText('Mouse — aim the cannon arc', px, y);
  y += 20;
  ctx.fillText('Click / Space — fire broadside', px, y);
  y += 20;
  ctx.fillText('R — restart · M — mute', px, y);

  // Latest message, bottom of the panel.
  if (s.message && s.messageT > 0) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'italic 14px Georgia, serif';
    const lines = wrapText(ctx, s.message, PANEL_W - 48);
    let my = H - 24 - (lines.length - 1) * 18;
    for (const line of lines) {
      ctx.fillText(line, px, my);
      my += 18;
    }
  }
  ctx.restore();
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur === '' ? w : `${cur} ${w}`;
    if (ctx.measureText(test).width > maxW && cur !== '') {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}

/** Big centred overlay: title screen or game over. */
export function drawOverlay(ctx, W, H, kind, s) {
  const cx = (W - PANEL_W) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(6, 20, 32, 0.72)';
  ctx.fillRect(0, 0, W - PANEL_W, H);
  ctx.textAlign = 'center';
  if (kind === 'title') {
    ctx.fillStyle = '#e8d9a8';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.fillText('BLACKTIDE', cx, H * 0.3);
    ctx.fillStyle = '#c9a227';
    ctx.font = 'italic 26px Georgia, serif';
    ctx.fillText("— Captain's Gambit —", cx, H * 0.3 + 44);
    ctx.fillStyle = '#fff';
    ctx.font = '18px Georgia, serif';
    ctx.fillText('Sail the charted sea. Sink the Red Reaper. Haul the cargo home.', cx, H * 0.3 + 92);
    ctx.fillText('Wind fills your sails — heavy cargo slows you down.', cx, H * 0.3 + 122);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('Click or press Enter to set sail', cx, H * 0.3 + 178);
    ctx.fillStyle = '#cbb98a';
    ctx.font = '15px Georgia, serif';
    ctx.fillText('WASD / arrows to steer · mouse to aim the cannon arc · click or Space to fire', cx, H * 0.3 + 214);
  } else {
    ctx.fillStyle = '#e8d9a8';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText(s.player.hull <= 0 ? 'THE SHIP IS LOST' : 'THE CREW IS GONE', cx, H * 0.32);
    ctx.fillStyle = '#fff';
    ctx.font = '22px Georgia, serif';
    ctx.fillText(`Score ${s.score} · ${s.sinks} ship${s.sinks === 1 ? '' : 's'} sunk · ${s.gold} gold hauled`, cx, H * 0.32 + 48);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('Press R to sail again', cx, H * 0.32 + 104);
  }
  ctx.restore();
}

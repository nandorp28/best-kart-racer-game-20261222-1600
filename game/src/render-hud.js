// render-hud.js — everything the driver reads at speed: position, lap
// counter, race clock, item slot, ember drift meter, speedometer,
// minimap with all eight karts, the live standings strip, event banners,
// plus the title screen, pause card and finish standings.

import {
  VIEW_WIDTH as W, VIEW_HEIGHT as H, TOTAL_LAPS, ITEMS, formatRaceTime,
  clampNumber,
} from './config.js';
import { TRACKS } from './track-layout.js';
import { drawItemIcon } from './render-karts.js';
import { ordinal, cupStandings, playerSpeedKmh } from './race-state.js';
import { DRIFT_CHARGE_SMALL, DRIFT_CHARGE_BIG } from './kart-physics.js';

function panel(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius || 14);
  ctx.fillStyle = 'rgba(8,10,18,0.68)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.stroke();
}

function boldText(ctx, text, x, y, size, color, align) {
  ctx.font = '900 ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color || '#ffffff';
  ctx.fillText(text, x, y);
}

export function drawRaceHud(ctx, state) {
  const player = state.player;
  // Position, huge, top-left.
  panel(ctx, 22, 20, 196, 108);
  boldText(ctx, 'POSITION', 40, 44, 19, '#ffd23e');
  boldText(ctx, player.position + '/8', 38, 92, 58, '#ffffff');
  drawStandingsStrip(ctx, state);

  // Lap counter and clocks, top-right.
  panel(ctx, W - 252, 20, 230, 108);
  boldText(ctx, 'LAP ' + Math.min(player.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS, W - 234, 54, 40, '#ffffff');
  boldText(ctx, 'TIME ' + formatRaceTime(state.raceTime), W - 234, 92, 21, '#bae6fd');
  boldText(ctx, 'BEST ' + formatRaceTime(player.bestLap), W - 234, 116, 19, '#a7f3d0');

  drawMinimap(ctx, state, W - 222, 146, 200);
  drawItemSlot(ctx, state);
  drawSpeedometer(ctx, state);
  drawEmberMeter(ctx, state);

  if (state.cornerToast.t > 0) {
    ctx.globalAlpha = clampNumber(state.cornerToast.t, 0, 1);
    boldText(ctx, '⌖ ' + state.cornerToast.text, W / 2, 128, 26, '#fef9c3', 'center');
    ctx.globalAlpha = 1;
  }
  if (state.banner.t > 0 && state.banner.text) {
    const pop = 1 + Math.max(0, state.banner.t - 1.2) * 0.12;
    ctx.save();
    ctx.translate(W / 2, 74);
    ctx.scale(pop, pop);
    boldText(ctx, state.banner.text, 0, 0, 44, '#ffd23e', 'center');
    ctx.restore();
  }
  if (player.inSlipstream && state.screen === 'race') {
    boldText(ctx, 'SLIPSTREAM…', W / 2, H - 196, 24, '#7dd3fc', 'center');
  }
  if (state.screen === 'countdown') drawCountdown(ctx, state);
}

function drawStandingsStrip(ctx, state) {
  const x = 22, y = 140;
  panel(ctx, x, y, 196, 8 * 27 + 14);
  state.standings.forEach((kart, i) => {
    const ry = y + 22 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,122,26,0.4)';
      ctx.beginPath();
      ctx.roundRect(x + 6, ry - 12, 184, 24, 7);
      ctx.fill();
    }
    ctx.fillStyle = kart.kartColor;
    ctx.beginPath();
    ctx.arc(x + 24, ry, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    boldText(ctx, (i + 1) + '  ' + kart.name, x + 42, ry, 19, kart.isPlayer ? '#ffd23e' : '#ffffff');
    if (kart.finished) boldText(ctx, '🏁', x + 168, ry, 17, '#ffffff', 'center');
  });
}

export function drawMinimap(ctx, state, x, y, size) {
  panel(ctx, x, y, size, size * 0.82);
  const outline = state.track.minimap;
  const pad = 16;
  const innerW = size - pad * 2;
  const innerH = size * 0.82 - pad * 2 - 14;
  const scale = Math.min(innerW, innerH);
  const ox = x + (size - scale * (outline[0].w || 1)) / 2;
  const oy = y + 20 + (innerH - scale * (outline[0].h || 1)) / 2;
  ctx.beginPath();
  outline.forEach((p, i) => {
    const px = ox + p.x * scale, py = oy + p.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.stroke();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#334155';
  ctx.stroke();
  // Start marker.
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(ox + outline[0].x * scale - 5, oy + outline[0].y * scale - 5, 10, 10);
  for (const kart of state.karts) {
    const frac = (((kart.dist % state.track.length) + state.track.length) % state.track.length) / state.track.length;
    const p = outline[Math.floor(frac * outline.length) % outline.length];
    ctx.fillStyle = kart.kartColor;
    ctx.beginPath();
    ctx.arc(ox + p.x * scale, oy + p.y * scale, kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  }
  boldText(ctx, state.track.meta.name, x + size / 2, y + 15, 15, '#ffd23e', 'center');
}

function drawItemSlot(ctx, state) {
  const player = state.player;
  const x = 22, y = H - 168, size = 118;
  panel(ctx, x, y, 152, size + 34);
  boldText(ctx, 'ITEM', x + 76, y + 17, 17, '#ffd23e', 'center');
  ctx.beginPath();
  ctx.roundRect(x + 29, y + 30, size - 24, size - 24, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = player.item ? ITEMS[player.item].color : 'rgba(255,255,255,0.4)';
  ctx.stroke();
  if (player.rouletteT > 0) {
    drawItemIcon(ctx, x + 76, y + 30 + (size - 24) / 2, 62, player.rouletteIcon);
    boldText(ctx, 'ROLLING…', x + 76, y + size + 18, 16, '#bae6fd', 'center');
  } else if (player.item) {
    drawItemIcon(ctx, x + 76, y + 30 + (size - 24) / 2, 66, player.item);
    const label = ITEMS[player.item].name + (player.itemCount > 1 ? ' ×' + player.itemCount : '');
    boldText(ctx, label, x + 76, y + size + 18, label.length > 12 ? 13.5 : 15, '#ffffff', 'center');
  } else {
    boldText(ctx, '?', x + 76, y + 30 + (size - 24) / 2, 54, 'rgba(255,255,255,0.45)', 'center');
    boldText(ctx, 'HIT A ? BOX', x + 76, y + size + 18, 15, '#cbd5e1', 'center');
  }
}

function drawSpeedometer(ctx, state) {
  const x = W - 238, y = H - 128;
  panel(ctx, x, y, 212, 104);
  boldText(ctx, String(playerSpeedKmh(state)), x + 118, y + 46, 58, '#ffffff', 'right');
  boldText(ctx, 'km/h', x + 128, y + 58, 22, '#ffd23e');
  if (state.player.boostT > 0 || state.player.surgeT > 0) {
    boldText(ctx, 'BOOST!', x + 106, y + 86, 21, '#ff7a1a', 'center');
  } else if (state.player.offroad) {
    boldText(ctx, 'OFF-ROAD!', x + 106, y + 86, 21, '#fca5a5', 'center');
  }
}

function drawEmberMeter(ctx, state) {
  const player = state.player;
  const x = W - 238, y = H - 176, w = 212;
  panel(ctx, x, y, w, 40);
  boldText(ctx, 'EMBER', x + 12, y + 20, 16, '#ffd23e');
  const barX = x + 76, barW = w - 90;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.roundRect(barX, y + 11, barW, 18, 9);
  ctx.fill();
  const charge = player.drift.active ? player.drift.charge : 0;
  const frac = clampNumber(charge / DRIFT_CHARGE_BIG, 0, 1);
  if (frac > 0) {
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.55, '#ff7a1a');
    grad.addColorStop(1, '#f43f5e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(barX, y + 11, barW * frac, 18, 9);
    ctx.fill();
  }
  const tickX = barX + barW * (DRIFT_CHARGE_SMALL / DRIFT_CHARGE_BIG);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(tickX - 1.5, y + 8, 3, 24);
}

function drawCountdown(ctx, state) {
  const shown = Math.ceil(state.countdownT - 0.6);
  const label = shown > 0 ? String(shown) : 'GO!';
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2, 252, 72, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,10,18,0.62)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = shown > 0 ? '#ffd23e' : '#4ade80';
  ctx.stroke();
  boldText(ctx, label, W / 2, 254, shown > 0 ? 84 : 62, shown > 0 ? '#ffffff' : '#4ade80', 'center');
  ctx.restore();
  boldText(ctx, state.track.meta.name + ' · 3 LAPS · 8 KARTS', W / 2, 356, 30, '#ffffff', 'center');
}

export function drawTitleScreen(ctx, state) {
  const buttons = [];
  ctx.fillStyle = 'rgba(6,8,16,0.42)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 56, 44, 640, 632);
  boldText(ctx, 'EMBERDRIFT', 92, 112, 76, '#ff7a1a');
  boldText(ctx, 'KART CUP', 92, 178, 76, '#ffffff');
  boldText(ctx, 'Slide the corner, bank the ember, release for boost.', 94, 228, 23, '#ffd23e');
  boldText(ctx, '3 circuits · 8 racers · 6 comeback items · 18 named corners', 94, 260, 20, '#bae6fd');
  boldText(ctx, 'ramp shortcuts · homing comets · oil slicks · slipstream', 94, 288, 20, '#bae6fd');

  TRACKS.forEach((track, i) => {
    const bx = 92, by = 318 + i * 74, bw = 568, bh = 62;
    const selected = state.selectedTrack === i;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 13);
    ctx.fillStyle = selected ? 'rgba(255,122,26,0.85)' : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.4)';
    ctx.stroke();
    boldText(ctx, (i + 1) + '. ' + track.name, bx + 20, by + 24, 26, '#ffffff');
    boldText(ctx, track.subtitle, bx + 20, by + 48, 17, selected ? '#fff7ed' : '#cbd5e1');
    buttons.push({ id: 'track:' + i, x: bx, y: by, w: bw, h: bh });
  });

  const raceBtn = { id: 'race', x: 92, y: 548, w: 272, h: 66 };
  const cupBtn = { id: 'cup', x: 388, y: 548, w: 272, h: 66 };
  for (const [btn, label, sub] of [
    [raceBtn, '▶  RACE', 'single 3-lap race'],
    [cupBtn, '🏆  CUP', 'all 3 circuits, points'],
  ]) {
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 14);
    ctx.fillStyle = btn.id === 'race' ? '#16a34a' : '#7c3aed';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    boldText(ctx, label, btn.x + btn.w / 2, btn.y + 26, 30, '#ffffff', 'center');
    boldText(ctx, sub, btn.x + btn.w / 2, btn.y + 52, 16, '#e0e7ff', 'center');
    buttons.push(btn);
  }
  boldText(ctx, '↑/W drive · ←→ steer · SHIFT drift · E item · P pause · M mute', 94, 648, 19, '#e2e8f0');
  return buttons;
}

export function drawPauseCard(ctx, state) {
  const buttons = [];
  ctx.fillStyle = 'rgba(6,8,16,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 230, 190, 460, 330);
  boldText(ctx, 'PAUSED', W / 2, 252, 54, '#ffffff', 'center');
  boldText(ctx, state.track.meta.name + ' · LAP ' + Math.min(state.player.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS, W / 2, 302, 22, '#ffd23e', 'center');
  const defs = [
    ['resume', '▶  RESUME'], ['restart', '↻  RESTART RACE'], ['title', '⌂  TITLE SCREEN'],
  ];
  defs.forEach(([id, label], i) => {
    const btn = { id, x: W / 2 - 170, y: 336 + i * 62, w: 340, h: 50 };
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    boldText(ctx, label, W / 2, btn.y + 26, 25, '#ffffff', 'center');
    buttons.push(btn);
  });
  return buttons;
}

export function drawFinishStandings(ctx, state) {
  const buttons = [];
  const x = W / 2 - 330, y = 66, w = 660;
  panel(ctx, x, y, w, 540);
  const place = state.player.finishPlace || state.player.position;
  boldText(ctx, place === 1 ? '🏆 YOU WIN!' : 'FINISHED ' + ordinal(place).toUpperCase(), W / 2, y + 52, 52,
    place === 1 ? '#ffd23e' : '#ffffff', 'center');
  boldText(ctx, state.track.meta.name + ' · 3 LAPS · BEST LAP ' + formatRaceTime(state.player.bestLap),
    W / 2, y + 96, 21, '#bae6fd', 'center');
  state.standings.forEach((kart, i) => {
    const ry = y + 140 + i * 42;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,122,26,0.45)';
      ctx.beginPath();
      ctx.roundRect(x + 26, ry - 18, w - 52, 38, 10);
      ctx.fill();
    }
    boldText(ctx, String(i + 1), x + 58, ry, 27, i === 0 ? '#ffd23e' : '#ffffff', 'center');
    ctx.fillStyle = kart.kartColor;
    ctx.beginPath();
    ctx.arc(x + 104, ry, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    boldText(ctx, kart.name, x + 132, ry, 26, kart.isPlayer ? '#ffd23e' : '#ffffff');
    const detail = kart.finished ? formatRaceTime(kart.finishTime) : 'LAP ' + Math.min(kart.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS;
    boldText(ctx, detail, x + w - 120, ry, 23, '#cbd5e1', 'right');
    if (state.cup.active) {
      boldText(ctx, state.cup.points[kart.id] + ' PTS', x + w - 44, ry, 21, '#a7f3d0', 'right');
    }
  });
  const cupDone = state.cup.active && state.cup.raceIndex >= 2;
  if (cupDone) {
    const champion = cupStandings(state)[0].kart;
    boldText(ctx, 'CUP CHAMPION: ' + champion.name + ' 🏆', W / 2, y + 492, 28, '#ffd23e', 'center');
  }
  const nextLabel = state.cup.active && !cupDone ? '▶  NEXT CUP RACE' : '↻  RACE AGAIN';
  const defs = [['next', nextLabel], ['title', '⌂  TITLE']];
  defs.forEach(([id, label], i) => {
    const btn = { id, x: x + 60 + i * 290, y: y + 512 - 34, w: 260, h: 52 };
    if (cupDone) btn.y = y + 512 - 18;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 13);
    ctx.fillStyle = id === 'next' ? '#16a34a' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    boldText(ctx, label, btn.x + btn.w / 2, btn.y + 27, 24, '#ffffff', 'center');
    buttons.push(btn);
  });
  return buttons;
}

export function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
}

export function drawCornerButtons(ctx, state) {
  const buttons = [];
  const defs = [
    ['pause', state.screen === 'paused' ? '▶' : '❚❚'],
    ['mute', state.audio.isMuted() ? '🔇' : '🔊'],
  ];
  defs.forEach(([id, label], i) => {
    const btn = { id, x: W / 2 - 52 + i * 56, y: H - 58, w: 48, h: 44 };
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 11);
    ctx.fillStyle = 'rgba(8,10,18,0.6)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.stroke();
    boldText(ctx, label, btn.x + btn.w / 2, btn.y + 23, 20, '#ffffff', 'center');
    buttons.push(btn);
  });
  return buttons;
}

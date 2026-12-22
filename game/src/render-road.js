// render-road.js — the pseudo-3D chase camera: projects the segmented
// circuit, paints sky, hills, grass, red-white edges, the dirt shortcut
// and the checkered finish line, then stands grandstands, trees, signs,
// the start gantry, item boxes, slicks, comets and rival karts on it in
// back-to-front order so hills hide what they should.

import {
  VIEW_WIDTH as W, VIEW_HEIGHT as H, SEGMENT_LENGTH, RUMBLE_LENGTH,
  ROAD_HALF_WIDTH, CAMERA_HEIGHT, CAMERA_DEPTH, PLAYER_Z, DRAW_DISTANCE,
  FOG_DENSITY, clampNumber, lerpNumber,
} from './config.js';
import { segmentAtDistance } from './track-layout.js';
import { drawKartRear, drawHomingComet, drawOilSlick } from './render-karts.js';

function projectPoint(point, cameraX, cameraY, cameraZ) {
  point.camera.x = point.worldX - cameraX;
  point.camera.y = point.worldY - cameraY;
  point.camera.z = point.worldZ - cameraZ;
  point.scale = CAMERA_DEPTH / Math.max(1, point.camera.z);
  point.screen.x = Math.round(W / 2 + point.scale * point.camera.x * W / 2);
  point.screen.y = Math.round(H / 2 - point.scale * point.camera.y * H / 2);
  point.screen.w = Math.round(point.scale * ROAD_HALF_WIDTH * W / 2);
}

export function projectTrackSegments(state) {
  const track = state.track;
  // Project in lap-local coordinates: total distance grows past one lap,
  // but segment world Z lives inside a single lap.
  const position = ((state.player.dist % track.length) + track.length) % track.length;
  const baseSegment = segmentAtDistance(track, position);
  const basePercent = ((position % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
  const playerSegment = segmentAtDistance(track, position + PLAYER_Z);
  const playerPercent = (((position + PLAYER_Z) % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
  const playerY = lerpNumber(playerSegment.y1, playerSegment.y2, playerPercent);
  const cameraY = playerY + CAMERA_HEIGHT;
  state.cameraY = cameraY;
  state.playerY = playerY;

  let maxY = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.count];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_DISTANCE, 2) * FOG_DENSITY / 4;
    seg.clip = maxY;
    const zBase = seg.index * SEGMENT_LENGTH;
    const loopZ = seg.looped ? track.length : 0;
    seg.p1.worldX = 0; seg.p1.worldY = seg.y1; seg.p1.worldZ = zBase + loopZ;
    seg.p2.worldX = 0; seg.p2.worldY = seg.y2; seg.p2.worldZ = zBase + SEGMENT_LENGTH + loopZ;
    projectPoint(seg.p1, state.player.x * ROAD_HALF_WIDTH - x, cameraY, position);
    projectPoint(seg.p2, state.player.x * ROAD_HALF_WIDTH - x - dx, cameraY, position);
    x += dx;
    dx += seg.curve;
    seg.visible = !(seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY);
    if (seg.visible) maxY = seg.p1.screen.y;
    seg.drawOrder = n;
  }
  state.baseSegmentIndex = baseSegment.index;
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

export function drawSkyAndHills(ctx, state) {
  const meta = state.track.meta;
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, meta.sky[0]);
  grad.addColorStop(0.45, meta.sky[1]);
  grad.addColorStop(0.78, meta.sky[2]);
  grad.addColorStop(1, meta.sky[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  if (state.trackIndex === 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173 + 41) % W;
      const sy = (i * 97 + 13) % 300;
      ctx.globalAlpha = 0.35 + ((i * 29) % 10) / 16;
      ctx.fillRect(sx, sy, 2.4, 2.4);
    }
    ctx.globalAlpha = 1;
  }
  // Sun or moon with a soft halo.
  const sunX = W * 0.78 - (state.skyOffset * 0.12 % 240);
  const sunY = state.trackIndex === 2 ? 96 : 150;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  halo.addColorStop(0, meta.sun);
  halo.addColorStop(0.32, 'rgba(255,240,190,0.55)');
  halo.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = meta.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, state.trackIndex === 2 ? 34 : 44, 0, Math.PI * 2);
  ctx.fill();
  // Clouds drifting with the bends.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 331 + 90 - state.skyOffset * (0.25 + i * 0.05)) % (W + 360) + W + 360) % (W + 360) - 180;
    const cy = 56 + (i * 53) % 150;
    const s = 0.7 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 44 * s, cy + 8 * s, 48 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 48 * s, cy + 7 * s, 52 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawHillLayer(ctx, state, meta.hillFar, 0.32, 330, 120, 7);
  drawHillLayer(ctx, state, meta.hillNear, 0.62, 392, 88, 11);
}

function drawHillLayer(ctx, state, color, parallax, baseY, amp, peaks) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  const offset = state.skyOffset * parallax;
  for (let px = 0; px <= W; px += 32) {
    const t = (px + offset) / W * peaks;
    const y = baseY - Math.abs(Math.sin(t * 1.7)) * amp - Math.sin(t * 4.3) * amp * 0.22;
    ctx.lineTo(px, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

export function drawRoadSurface(ctx, state) {
  const meta = state.track.meta;
  const track = state.track;
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(state.baseSegmentIndex + n) % track.count];
    if (!seg.visible) continue;
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const stripe = Math.floor(seg.index / RUMBLE_LENGTH) % 2;
    ctx.fillStyle = meta.grass[stripe];
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    const r1 = p1.w / 5.5, r2 = p2.w / 5.5;
    polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, meta.rumble[stripe]);
    polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, meta.rumble[stripe]);
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, meta.road[stripe]);
    if (seg.isDirtCut) {
      polygon(ctx, p1.x + p1.w, p1.y, p1.x + p1.w * 1.58, p1.y, p2.x + p2.w * 1.58, p2.y, p2.x + p2.w, p2.y, meta.sand);
      polygon(ctx, p1.x + p1.w * 1.16, p1.y, p1.x + p1.w * 1.24, p1.y, p2.x + p2.w * 1.24, p2.y, p2.x + p2.w * 1.16, p2.y, 'rgba(90,60,30,0.45)');
      polygon(ctx, p1.x + p1.w * 1.38, p1.y, p1.x + p1.w * 1.46, p1.y, p2.x + p2.w * 1.46, p2.y, p2.x + p2.w * 1.38, p2.y, 'rgba(90,60,30,0.45)');
    }
    if (seg.isFinishLine) drawCheckeredLine(ctx, p1, p2);
    if (stripe === 0) {
      for (const laneX of [-1 / 3, 1 / 3]) {
        const lw1 = Math.max(1, p1.w * 0.022), lw2 = Math.max(1, p2.w * 0.022);
        polygon(ctx,
          p1.x + p1.w * laneX - lw1, p1.y, p1.x + p1.w * laneX + lw1, p1.y,
          p2.x + p2.w * laneX + lw2, p2.y, p2.x + p2.w * laneX - lw2, p2.y, meta.lane);
      }
    }
    if (seg.fog > 0.02) {
      ctx.globalAlpha = clampNumber(seg.fog, 0, 0.92);
      ctx.fillStyle = meta.fog;
      ctx.fillRect(0, p2.y, W, p1.y - p2.y);
      ctx.globalAlpha = 1;
    }
  }
}

function drawCheckeredLine(ctx, p1, p2) {
  const cols = 10, rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const t0 = r / rows, t1 = (r + 1) / rows;
      const yA = lerpNumber(p1.y, p2.y, t0), yB = lerpNumber(p1.y, p2.y, t1);
      const xA = lerpNumber(p1.x, p2.x, t0), xB = lerpNumber(p1.x, p2.x, t1);
      const wA = lerpNumber(p1.w, p2.w, t0), wB = lerpNumber(p1.w, p2.w, t1);
      const fx0 = -1 + c * 0.2, fx1 = fx0 + 0.2;
      polygon(ctx, xA + wA * fx0, yA, xA + wA * fx1, yA, xB + wB * fx1, yB, xB + wB * fx0, yB,
        (r + c) % 2 === 0 ? '#111827' : '#ffffff');
    }
  }
}

// Screen position of anything standing on the track at (dist, x).
export function screenPositionOnTrack(state, dist, x) {
  const track = state.track;
  const seg = segmentAtDistance(track, dist);
  const percent = (((dist % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const scale = lerpNumber(seg.p1.scale || 0, seg.p2.scale || 0, percent);
  return {
    seg,
    scale,
    x: lerpNumber(seg.p1.screen.x || W / 2, seg.p2.screen.x || W / 2, percent) + scale * x * ROAD_HALF_WIDTH * W / 2,
    y: lerpNumber(seg.p1.screen.y || H, seg.p2.screen.y || H, percent),
  };
}

export function drawRoadsideAndRacers(ctx, state) {
  const track = state.track;
  const playerDist = state.player.dist;
  for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
    const seg = track.segments[(state.baseSegmentIndex + n) % track.count];
    // Foreground segments fail the road-visibility test (their surface
    // is below the screen) but karts standing on them must still draw:
    // that is the rival right beside you on the grid.
    if (!seg.visible && n > 12) continue;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, seg.visible ? seg.clip : H);
    ctx.clip();
    if (seg.visible) for (const sprite of seg.sprites) drawScenerySprite(ctx, state, seg, sprite);
    if (seg.itemBoxes) {
      for (const box of seg.itemBoxes) {
        if (box.active) drawFloatingItemBox(ctx, state, seg, box);
      }
    }
    for (const slick of state.slicks) {
      if (segmentAtDistance(track, slick.dist) === seg) {
        const pos = screenPositionOnTrack(state, slick.dist, slick.x);
        drawOilSlick(ctx, pos.x, pos.y, pos.scale * W / 2 * 760);
      }
    }
    for (const particle of state.particles) {
      if (segmentAtDistance(track, particle.dist) === seg) drawParticle(ctx, state, particle);
    }
    for (const comet of state.projectiles) {
      if (segmentAtDistance(track, comet.dist) === seg) {
        const pos = screenPositionOnTrack(state, comet.dist, comet.x);
        drawHomingComet(ctx, pos.x, pos.y - pos.scale * W / 2 * 520, pos.scale * W / 2 * 560, state.time);
      }
    }
    // Rival karts standing on this segment, furthest first within it.
    const rivalsHere = state.karts
      .filter((kart) => !kart.isPlayer && segmentAtDistance(track, kart.dist) === seg &&
        kart.dist - playerDist > -700 && kart.dist - playerDist < DRAW_DISTANCE * SEGMENT_LENGTH)
      .sort((a, b) => b.dist - a.dist);
    for (const kart of rivalsHere) {
      const pos = screenPositionOnTrack(state, kart.dist, kart.x);
      const kartW = pos.scale * W / 2 * 780;
      if (kartW > 6) drawKartRear(ctx, pos.x, pos.y, kartW, kart, state.time, false);
    }
    ctx.restore();
  }
}

function drawParticle(ctx, state, particle) {
  const pos = screenPositionOnTrack(state, particle.dist, particle.x);
  const size = pos.scale * W / 2 * 620 * particle.size;
  const alpha = clampNumber(particle.life / particle.maxLife, 0, 1);
  ctx.save();
  if (particle.kind === 'smoke') ctx.fillStyle = 'rgba(240,244,248,' + (0.55 * alpha) + ')';
  else if (particle.kind === 'dust') ctx.fillStyle = 'rgba(196,154,92,' + (0.6 * alpha) + ')';
  else ctx.fillStyle = 'rgba(255,190,60,' + (0.9 * alpha) + ')';
  ctx.beginPath();
  ctx.arc(pos.x, pos.y - size * 0.35, Math.max(2, size * (1.25 - alpha * 0.4)), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawFloatingItemBox(ctx, state, seg, box) {
  const dist = seg.index * SEGMENT_LENGTH + SEGMENT_LENGTH / 2;
  const rel = ((dist - state.player.dist) % state.track.length + state.track.length) % state.track.length;
  if (rel < 1250) return; // passing through the box: it would fill the screen
  const pos = screenPositionOnTrack(state, state.player.dist + rel, box.x);
  const size = pos.scale * W / 2 * 640;
  if (size < 7) return;
  const bob = Math.sin(state.time * 3.4 + box.x * 5) * size * 0.09;
  const cy = pos.y - size * 0.95 + bob;
  ctx.save();
  const glow = ctx.createRadialGradient(pos.x, cy, size * 0.1, pos.x, cy, size * 0.95);
  glow.addColorStop(0, 'rgba(255,210,62,0.75)');
  glow.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(pos.x - size, cy - size, size * 2, size * 2);
  ctx.translate(pos.x, cy);
  ctx.rotate(Math.sin(state.time * 2.2 + box.x * 4) * 0.14);
  const grad = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.55, '#818cf8');
  grad.addColorStop(1, '#f472b6');
  ctx.fillStyle = grad;
  const r = size * 0.18;
  ctx.beginPath();
  ctx.roundRect(-size / 2, -size / 2, size, size, r);
  ctx.fill();
  ctx.lineWidth = Math.max(2, size * 0.07);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 ' + Math.round(size * 0.72) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, size * 0.03);
  ctx.restore();
}

function drawScenerySprite(ctx, state, seg, sprite) {
  const scale = seg.p1.scale || 0;
  const destX = seg.p1.screen.x + scale * sprite.offset * ROAD_HALF_WIDTH * W / 2;
  const destY = seg.p1.screen.y;
  const unit = scale * W / 2;
  if (unit <= 0) return;
  ctx.save();
  switch (sprite.type) {
    case 'tree': drawTree(ctx, destX, destY, unit * 1400 * (sprite.scale || 1), state.trackIndex); break;
    case 'cactus': drawCactus(ctx, destX, destY, unit * 1200 * (sprite.scale || 1)); break;
    case 'rock': drawRock(ctx, destX, destY, unit * 620); break;
    case 'cone': drawCone(ctx, destX, destY, unit * 460); break;
    case 'lamp': drawLamp(ctx, destX, destY, unit * 1900); break;
    case 'banner': drawBannerFlag(ctx, destX, destY, unit * 2100, seg.index); break;
    case 'grandstand': drawGrandstand(ctx, destX, destY, unit * 4300); break;
    case 'cornerSign': drawSignBoard(ctx, destX, destY, unit * 1900, sprite.label, '#14532d'); break;
    case 'shortcutSign': drawSignBoard(ctx, destX, destY, unit * 2100, 'SHORTCUT →', '#9a3412'); break;
    case 'ramp': drawEmberRamp(ctx, state, seg); break;
    case 'gantry': drawStartGantry(ctx, state, seg); break;
  }
  ctx.restore();
}

function drawTree(ctx, x, baseY, h, trackIndex) {
  if (h < 8) return;
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - h * 0.045, baseY - h * 0.34, h * 0.09, h * 0.34);
  const greens = trackIndex === 1 ? ['#14532d', '#166534', '#15803d'] : ['#166534', '#16a34a', '#22c55e'];
  greens.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + (i - 1) * h * 0.17, baseY - h * (0.52 + i * 0.16), h * (0.30 - i * 0.045), 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawCactus(ctx, x, baseY, h) {
  if (h < 8) return;
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.roundRect(x - h * 0.09, baseY - h, h * 0.18, h, h * 0.09);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x - h * 0.30, baseY - h * 0.72, h * 0.13, h * 0.34, h * 0.06);
  ctx.roundRect(x + h * 0.17, baseY - h * 0.86, h * 0.13, h * 0.40, h * 0.06);
  ctx.fill();
}

function drawRock(ctx, x, baseY, w) {
  if (w < 6) return;
  ctx.fillStyle = '#8a8f98';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, baseY);
  ctx.lineTo(x - w * 0.28, baseY - w * 0.42);
  ctx.lineTo(x + w * 0.12, baseY - w * 0.55);
  ctx.lineTo(x + w * 0.5, baseY - w * 0.18);
  ctx.lineTo(x + w * 0.5, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.28, baseY - w * 0.42);
  ctx.lineTo(x + w * 0.12, baseY - w * 0.55);
  ctx.lineTo(x + w * 0.05, baseY - w * 0.2);
  ctx.closePath();
  ctx.fill();
}

function drawCone(ctx, x, baseY, h) {
  if (h < 5) return;
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(x - h * 0.34, baseY);
  ctx.lineTo(x, baseY - h);
  ctx.lineTo(x + h * 0.34, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x - h * 0.19, baseY - h * 0.42);
  ctx.lineTo(x + h * 0.19, baseY - h * 0.42);
  ctx.lineTo(x + h * 0.13, baseY - h * 0.62);
  ctx.lineTo(x - h * 0.13, baseY - h * 0.62);
  ctx.closePath();
  ctx.fill();
}

function drawLamp(ctx, x, baseY, h) {
  if (h < 10) return;
  ctx.strokeStyle = '#1f2430';
  ctx.lineWidth = Math.max(2, h * 0.03);
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, baseY - h);
  ctx.stroke();
  const glow = ctx.createRadialGradient(x, baseY - h, 2, x, baseY - h, h * 0.34);
  glow.addColorStop(0, 'rgba(254,240,138,0.95)');
  glow.addColorStop(1, 'rgba(254,240,138,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - h * 0.34, baseY - h * 1.34, h * 0.68, h * 0.68);
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(x, baseY - h, h * 0.055, 0, Math.PI * 2);
  ctx.fill();
}

function drawBannerFlag(ctx, x, baseY, h, seed) {
  if (h < 14) return;
  const colors = ['#ff7a1a', '#38bdf8', '#f43f5e', '#4ade80'];
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = Math.max(2, h * 0.025);
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, baseY - h);
  ctx.stroke();
  ctx.fillStyle = colors[Math.abs(seed) % colors.length];
  ctx.beginPath();
  ctx.moveTo(x, baseY - h);
  ctx.lineTo(x + h * 0.52, baseY - h * 0.88);
  ctx.lineTo(x, baseY - h * 0.74);
  ctx.closePath();
  ctx.fill();
}

function drawGrandstand(ctx, cx, baseY, w) {
  if (w < 30) return;
  const h = w * 0.42;
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - w / 2, baseY - h, w, h);
  const crowdColors = ['#fca5a5', '#fde68a', '#93c5fd', '#86efac', '#f9a8d4', '#ffffff'];
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = crowdColors[(row * 7 + i * 3) % crowdColors.length];
      const px = cx - w / 2 + (i + 0.5) * w / 26;
      const py = baseY - h * 0.16 - row * h * 0.15;
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.4, w * 0.011), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ff7a1a';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.56, baseY - h);
  ctx.lineTo(cx, baseY - h * 1.22);
  ctx.lineTo(cx + w * 0.56, baseY - h);
  ctx.closePath();
  ctx.fill();
  if (w > 170) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + Math.round(w * 0.062) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EMBERDRIFT CUP', cx, baseY - h * 0.93);
  }
}

function drawSignBoard(ctx, x, baseY, w, label, color) {
  if (w < 26) return;
  const h = w * 0.34;
  ctx.fillStyle = '#4b3621';
  ctx.fillRect(x - w * 0.03, baseY - h * 0.9, w * 0.06, h * 0.9);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, baseY - h * 1.75, w, h, w * 0.05);
  ctx.fill();
  ctx.lineWidth = Math.max(2, w * 0.018);
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  if (w > 80) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 ' + Math.round(Math.min(w * 0.13, 30)) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), x, baseY - h * 1.24);
  }
}

function drawEmberRamp(ctx, state, seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  polygon(ctx, p1.x + p1.w * 0.62, p1.y, p1.x + p1.w * 1.5, p1.y,
    p2.x + p2.w * 1.5, p2.y - p2.w * 0.34, p2.x + p2.w * 0.62, p2.y - p2.w * 0.34, '#b45309');
  for (let i = 0; i < 4; i++) {
    const fx = 0.72 + i * 0.2;
    polygon(ctx, p1.x + p1.w * fx, p1.y, p1.x + p1.w * (fx + 0.1), p1.y,
      p2.x + p2.w * (fx + 0.1), p2.y - p2.w * 0.34, p2.x + p2.w * fx, p2.y - p2.w * 0.34,
      i % 2 ? '#f8f9fa' : '#ff7a1a');
  }
}

function drawStartGantry(ctx, state, seg) {
  const p = seg.p1.screen;
  const postX = p.w * 1.28;
  const beamY = p.y - p.w * 1.38;
  const postW = Math.max(4, p.w * 0.09);
  ctx.fillStyle = '#1f2430';
  ctx.fillRect(p.x - postX - postW / 2, beamY, postW, p.y - beamY);
  ctx.fillRect(p.x + postX - postW / 2, beamY, postW, p.y - beamY);
  // Checkered beam with the cup name.
  const beamH = Math.max(16, p.w * 0.34);
  const cols = 16;
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < 2; r++) {
      ctx.fillStyle = (c + r) % 2 ? '#111827' : '#ffffff';
      ctx.fillRect(p.x - postX + c * (postX * 2 / cols), beamY + r * beamH / 2, postX * 2 / cols + 1, beamH / 2 + 1);
    }
  }
  ctx.fillStyle = '#ff7a1a';
  const plateW = postX * 1.25, plateH = beamH * 1.15;
  ctx.beginPath();
  ctx.roundRect(p.x - plateW / 2, beamY + beamH * 0.92, plateW, plateH, 10);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  if (plateW > 150) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + Math.round(plateH * 0.52) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.track.meta.name, p.x, beamY + beamH * 0.92 + plateH / 2);
  }
  // Bunting under the beam.
  const flagColors = ['#ff7a1a', '#ffd23e', '#38bdf8', '#4ade80', '#f43f5e'];
  for (let i = 0; i < 12; i++) {
    const fx = p.x - postX + (i + 0.5) * postX * 2 / 12;
    ctx.fillStyle = flagColors[i % flagColors.length];
    ctx.beginPath();
    ctx.moveTo(fx - postX / 14, beamY + beamH);
    ctx.lineTo(fx + postX / 14, beamY + beamH);
    ctx.lineTo(fx, beamY + beamH + p.w * 0.16);
    ctx.closePath();
    ctx.fill();
  }
}

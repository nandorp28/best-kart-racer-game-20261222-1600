// render-karts.js — draws every kart from the chase camera: fat rear
// tyres, coloured bodywork, spoiler, driver and helmet, boost flames,
// the bubble shield, spin-out rotation, name tags, plus the homing
// comet, oil slicks and item icons. All shapes, no image assets.

import { ITEMS } from './config.js';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBoostFlames(ctx, cx, baseY, w, time, surge) {
  const flicker = 0.75 + Math.sin(time * 47) * 0.25 + Math.random() * 0.15;
  for (const side of [-1, 1]) {
    const ex = cx + side * w * 0.17;
    const len = w * (surge ? 0.62 : 0.46) * flicker;
    const grad = ctx.createLinearGradient(ex, baseY, ex, baseY + len);
    grad.addColorStop(0, surge ? '#fef08a' : '#fff7cc');
    grad.addColorStop(0.35, surge ? '#f472b6' : '#ffb020');
    grad.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(ex - w * 0.075, baseY);
    ctx.lineTo(ex + w * 0.075, baseY);
    ctx.lineTo(ex, baseY + len);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawKartRear(ctx, cx, baseY, w, kart, time, isPlayerView) {
  const h = w * 0.74;
  ctx.save();
  // Ground shadow (shrinks while the kart is airborne over the ramp).
  const airLift = (kart.airH || 0) * w * 0.34;
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + w * 0.02, w * (0.52 - (kart.airH || 0) * 0.07), w * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(cx, baseY - airLift);
  if (kart.spinT > 0) ctx.rotate(Math.sin(kart.spinAngle) * 0.9);
  else if (kart.drift.active) ctx.rotate(-kart.drift.dir * 0.16);
  else ctx.rotate((kart.lean || 0) * -0.045);
  ctx.translate(-cx, -(baseY - airLift));
  const top = baseY - airLift - h;

  if (kart.boostT > 0 || kart.surgeT > 0) {
    drawBoostFlames(ctx, cx, baseY - airLift - h * 0.06, w, time, kart.surgeT > 0);
  }

  // Rear tyres with hub caps and tread shine.
  for (const side of [-1, 1]) {
    const tx = cx + side * w * 0.40 - w * 0.11;
    ctx.fillStyle = '#14161c';
    roundedRect(ctx, tx, baseY - airLift - h * 0.46, w * 0.22, h * 0.46, w * 0.06);
    ctx.fill();
    ctx.fillStyle = '#2b2f3a';
    roundedRect(ctx, tx + w * 0.03, baseY - airLift - h * 0.42, w * 0.05, h * 0.38, w * 0.02);
    ctx.fill();
    ctx.fillStyle = '#d7dde8';
    ctx.beginPath();
    ctx.arc(cx + side * w * 0.40, baseY - airLift - h * 0.20, w * 0.055, 0, Math.PI * 2);
    ctx.fill();
  }
  // Front tyres peeking out.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1b1e26';
    roundedRect(ctx, cx + side * w * 0.335 - w * 0.065, baseY - airLift - h * 0.52, w * 0.13, h * 0.30, w * 0.04);
    ctx.fill();
  }

  // Bodywork: wide rear cowl tapering to the nose.
  ctx.fillStyle = kart.kartColor;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.40, baseY - airLift - h * 0.10);
  ctx.lineTo(cx - w * 0.30, top + h * 0.42);
  ctx.lineTo(cx - w * 0.13, top + h * 0.30);
  ctx.lineTo(cx + w * 0.13, top + h * 0.30);
  ctx.lineTo(cx + w * 0.30, top + h * 0.42);
  ctx.lineTo(cx + w * 0.40, baseY - airLift - h * 0.10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.30, top + h * 0.42);
  ctx.lineTo(cx - w * 0.13, top + h * 0.30);
  ctx.lineTo(cx + w * 0.02, top + h * 0.30);
  ctx.lineTo(cx - w * 0.10, top + h * 0.48);
  ctx.closePath();
  ctx.fill();
  // Racing stripe and number roundel.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - w * 0.045, top + h * 0.34, w * 0.09, h * 0.42);
  ctx.beginPath();
  ctx.arc(cx, baseY - airLift - h * 0.24, w * 0.105, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.font = '900 ' + Math.round(w * 0.13) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.id + 1), cx, baseY - airLift - h * 0.235);

  // Exhaust pipes.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#9aa5b5';
    roundedRect(ctx, cx + side * w * 0.17 - w * 0.045, baseY - airLift - h * 0.16, w * 0.09, h * 0.13, w * 0.02);
    ctx.fill();
    ctx.fillStyle = '#374151';
    ctx.beginPath();
    ctx.ellipse(cx + side * w * 0.17, baseY - airLift - h * 0.045, w * 0.038, w * 0.026, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Spoiler on two struts.
  ctx.fillStyle = '#1f2430';
  ctx.fillRect(cx - w * 0.20, top + h * 0.10, w * 0.05, h * 0.24);
  ctx.fillRect(cx + w * 0.15, top + h * 0.10, w * 0.05, h * 0.24);
  ctx.fillStyle = kart.kartColor;
  roundedRect(ctx, cx - w * 0.42, top, w * 0.84, h * 0.13, w * 0.04);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(cx - w * 0.42, top + h * 0.09, w * 0.84, h * 0.04);
  if (w > 90) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 ' + Math.round(w * 0.085) + 'px system-ui, sans-serif';
    ctx.fillText('EMBERDRIFT', cx, top + h * 0.068);
  }

  // Driver: suit, arms, helmet with stripe.
  ctx.fillStyle = kart.suit;
  roundedRect(ctx, cx - w * 0.16, top + h * 0.30, w * 0.32, h * 0.34, w * 0.08);
  ctx.fill();
  ctx.strokeStyle = kart.suit;
  ctx.lineWidth = w * 0.075;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + side * w * 0.14, top + h * 0.38);
    ctx.lineTo(cx + side * w * 0.27, top + h * 0.52);
    ctx.stroke();
  }
  ctx.fillStyle = kart.helmet;
  ctx.beginPath();
  ctx.arc(cx, top + h * 0.24, w * 0.155, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.kartColor;
  ctx.beginPath();
  ctx.arc(cx, top + h * 0.24, w * 0.155, Math.PI * 1.15, Math.PI * 1.85);
  ctx.lineTo(cx, top + h * 0.24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.06, top + h * 0.17, w * 0.045, w * 0.028, -0.6, 0, Math.PI * 2);
  ctx.fill();

  if (kart.shieldT > 0) {
    ctx.strokeStyle = 'rgba(74,222,128,0.95)';
    ctx.lineWidth = Math.max(2, w * 0.022);
    ctx.fillStyle = 'rgba(74,222,128,0.16)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - airLift - h * 0.42, w * 0.60, h * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Rival name tag so the field reads at a glance.
  if (!isPlayerView && w > 46) {
    ctx.save();
    ctx.font = '800 ' + Math.max(13, Math.round(w * 0.13)) + 'px system-ui, sans-serif';
    const label = kart.name;
    const tw = ctx.measureText(label).width + 16;
    const ty = baseY - airLift - h - 26;
    ctx.fillStyle = 'rgba(10,12,20,0.72)';
    roundedRect(ctx, cx - tw / 2, ty - 13, tw, 26, 8);
    ctx.fill();
    ctx.fillStyle = kart.kartColor;
    ctx.beginPath();
    ctx.arc(cx - tw / 2 + 12, ty, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx + 7, ty + 1);
    ctx.restore();
  }
}

export function drawHomingComet(ctx, cx, cy, size, time) {
  ctx.save();
  const trail = ctx.createLinearGradient(cx, cy + size * 1.6, cx, cy);
  trail.addColorStop(0, 'rgba(56,189,248,0)');
  trail.addColorStop(1, 'rgba(125,211,252,0.85)');
  ctx.fillStyle = trail;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.34, cy);
  ctx.lineTo(cx + size * 0.34, cy);
  ctx.lineTo(cx, cy + size * 1.7);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(cx, cy, size * 0.1, cx, cy, size * 0.85);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.45, '#7dd3fc');
  glow.addColorStop(1, 'rgba(2,132,199,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '900 ' + Math.round(size * 0.9) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☄', cx, cy + Math.sin(time * 9) * 2);
  ctx.restore();
}

export function drawOilSlick(ctx, cx, cy, w) {
  ctx.save();
  ctx.fillStyle = 'rgba(17,12,32,0.88)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, w * 0.5, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(167,139,250,0.55)';
  ctx.beginPath();
  ctx.ellipse(cx - w * 0.14, cy - w * 0.03, w * 0.20, w * 0.055, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(56,189,248,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx + w * 0.16, cy + w * 0.02, w * 0.14, w * 0.04, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawItemIcon(ctx, cx, cy, size, itemId) {
  const item = ITEMS[itemId];
  if (!item) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = item.color;
  ctx.strokeStyle = item.color;
  if (itemId === 'turbo' || itemId === 'triple') {
    const count = itemId === 'triple' ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const ox = (i - (count - 1) / 2) * size * 0.34;
      ctx.beginPath();
      ctx.moveTo(ox - size * 0.16, -size * 0.34);
      ctx.lineTo(ox + size * 0.20, 0);
      ctx.lineTo(ox - size * 0.16, size * 0.34);
      ctx.lineTo(ox - size * 0.02, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (itemId === 'comet') {
    ctx.beginPath();
    ctx.arc(size * 0.14, -size * 0.14, size * 0.30, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = size * 0.11;
    ctx.lineCap = 'round';
    for (const off of [-0.28, 0, 0.28]) {
      ctx.beginPath();
      ctx.moveTo(-size * 0.05 + off * size * 0.4, size * 0.05 + off * size * 0.4);
      ctx.lineTo(-size * 0.42 + off * size * 0.4, size * 0.42 + off * size * 0.4);
      ctx.stroke();
    }
  } else if (itemId === 'shield') {
    ctx.lineWidth = size * 0.13;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-size * 0.13, -size * 0.16, size * 0.10, size * 0.06, -0.7, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'oil') {
    ctx.beginPath();
    ctx.ellipse(0, size * 0.10, size * 0.42, size * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.14, size * 0.02, size * 0.15, size * 0.06, -0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (itemId === 'surge') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const radius = i % 2 === 0 ? size * 0.46 : size * 0.20;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

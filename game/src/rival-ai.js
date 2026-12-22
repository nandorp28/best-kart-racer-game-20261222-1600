// rival-ai.js — the seven rival drivers: each follows a racing line that
// hugs the inside of the next bend, brakes for sharp corners, dodges oil
// and slower karts, fires items on a human-ish timer, and rubber-bands
// gently so the pack stays a race instead of a parade.

import { MAX_SPEED, clampNumber } from './config.js';
import { segmentAtDistance, segmentAheadOf } from './track-layout.js';
import { topSpeedForKart, isKartOffroad, advanceKartAlongTrack, emitKartParticles } from './kart-physics.js';
import { useHeldItem } from './item-system.js';

export function racingLineOffset(state, kart) {
  const seg = segmentAtDistance(state.track, kart.dist);
  const ahead = segmentAheadOf(state.track, seg, 14);
  const bend = seg.curve * 0.4 + ahead.curve * 0.6;
  // Apex on the inside of the bend, plus each rival's own line preference.
  return clampNumber(-bend * 0.17 + kart.laneBias, -0.78, 0.78);
}

export function rivalTargetSpeed(state, kart) {
  const seg = segmentAtDistance(state.track, kart.dist);
  const ahead = segmentAheadOf(state.track, seg, 12);
  const sharpest = Math.max(Math.abs(seg.curve), Math.abs(ahead.curve));
  let target = MAX_SPEED * kart.skill;
  if (sharpest > 3.4) target *= 0.80;
  else if (sharpest > 2.4) target *= 0.89;
  else if (sharpest > 1.4) target *= 0.96;
  // Mild rubber-banding: far behind speeds up a touch, far ahead eases.
  const gapToPlayer = state.player.dist - kart.dist;
  target *= 1 + clampNumber(gapToPlayer / 90000, -0.045, 0.06);
  if (kart.finished) target *= 0.72;
  return target;
}

export function updateRivalKart(state, kart, dt) {
  kart.offroad = isKartOffroad(state.track, kart);
  let desiredX = racingLineOffset(state, kart);

  // Dodge oil slicks and the kart directly ahead.
  for (const slick of state.slicks) {
    const gap = slick.dist - kart.dist;
    if (gap > 0 && gap < 2600 && Math.abs(slick.x - kart.x) < 0.55) {
      desiredX = clampNumber(slick.x + (kart.x <= slick.x ? -0.85 : 0.85), -0.9, 0.9);
    }
  }
  for (const other of state.karts) {
    if (other === kart) continue;
    const gap = other.dist - kart.dist;
    if (gap > 0 && gap < 1100 && Math.abs(other.x - kart.x) < 0.5 && kart.speed > other.speed) {
      desiredX = clampNumber(other.x + (kart.x <= other.x ? -0.8 : 0.8), -0.92, 0.92);
    }
  }
  // Sometimes a rival goes for the item boxes instead of the apex.
  if (!kart.item && kart.rouletteT <= 0 && kart.itemHunger > 0.55) {
    const seg = segmentAtDistance(state.track, kart.dist);
    const soon = segmentAheadOf(state.track, seg, 10);
    if (soon.itemBoxes) {
      const open = soon.itemBoxes.find((box) => box.active);
      if (open) desiredX = open.x;
    }
  }

  const steerSpeed = kart.spinT > 0 ? 0 : 1.55;
  kart.x += clampNumber(desiredX - kart.x, -steerSpeed * dt, steerSpeed * dt);
  kart.lean = clampNumber((desiredX - kart.x) * 1.4, -1, 1);
  kart.drift.active = Math.abs(segmentAtDistance(state.track, kart.dist).curve) > 3.1 &&
    kart.speed > MAX_SPEED * 0.62 && kart.spinT <= 0;
  if (kart.drift.active) kart.drift.dir = kart.lean >= 0 ? 1 : -1;

  const target = Math.min(rivalTargetSpeed(state, kart), topSpeedForKart(kart) * 1.02);
  if (kart.spinT > 0) kart.speed = Math.max(MAX_SPEED * 0.14, kart.speed - MAX_SPEED * 0.8 * dt);
  else if (kart.speed < target) kart.speed += MAX_SPEED * 0.30 * dt * (kart.boostT > 0 ? 1.8 : 1);
  else kart.speed -= MAX_SPEED * 0.42 * dt;
  kart.speed = clampNumber(kart.speed, 0, MAX_SPEED * 1.45);

  advanceKartAlongTrack(state, kart, dt);
  emitKartParticles(state, kart, dt);

  if (kart.item && state.screen === 'race') {
    kart.itemTimer -= dt;
    if (kart.itemTimer <= 0) useHeldItem(state, kart);
  }
}

// The same brain drives the player's kart in attract mode, after the
// finish, and in the headless autopilot validation run.
export function driveKartWithAi(state, kart, dt) {
  const wasPlayer = kart.isPlayer;
  kart.isPlayer = false;
  updateRivalKart(state, kart, dt);
  kart.isPlayer = wasPlayer;
}

// item-system.js — the comeback economy: floating item boxes you drive
// through, a position-weighted roulette (leaders defend, last place gets
// the rocket), and the six items themselves — ember turbo, triple ember,
// homing comet, bubble shield, oil slick and comet surge. A hit spins a
// kart exactly once; a shield eats exactly one hit.

import { ITEMS, MAX_SPEED, clampNumber } from './config.js';
import { segmentAtDistance } from './track-layout.js';

// Weights per item by race position band: [1st-2nd, 3rd-5th, 6th-8th].
const POSITION_WEIGHTS = {
  turbo:  [34, 30, 18],
  triple: [4, 12, 20],
  comet:  [6, 26, 24],
  shield: [30, 16, 6],
  oil:    [26, 12, 4],
  surge:  [0, 4, 28],
};

export function rollItemForPosition(position, random) {
  const band = position <= 2 ? 0 : position <= 5 ? 1 : 2;
  let total = 0;
  for (const id of Object.keys(POSITION_WEIGHTS)) total += POSITION_WEIGHTS[id][band];
  let roll = (random || Math.random)() * total;
  for (const id of Object.keys(POSITION_WEIGHTS)) {
    roll -= POSITION_WEIGHTS[id][band];
    if (roll <= 0) return id;
  }
  return 'turbo';
}

export function checkItemBoxPickups(state, kart) {
  if (kart.item || kart.rouletteT > 0) return;
  const seg = segmentAtDistance(state.track, kart.dist);
  if (!seg.itemBoxes) return;
  for (const box of seg.itemBoxes) {
    if (box.active && Math.abs(kart.x - box.x) < 0.36 && kart.airT <= 0) {
      box.active = false;
      box.respawnT = 6;
      kart.rouletteT = kart.isPlayer ? 0.75 : 0.25;
      kart.pendingItem = rollItemForPosition(kart.position || 8);
      if (kart.isPlayer) state.audio.itemPickup();
      return;
    }
  }
}

export function updateItemRoulette(state, kart, dt) {
  if (kart.rouletteT > 0) {
    kart.rouletteT -= dt;
    kart.rouletteIcon = Object.keys(ITEMS)[Math.floor(state.time * 14 + kart.id) % 6];
    if (kart.rouletteT <= 0) {
      kart.item = kart.pendingItem;
      kart.itemCount = kart.item === 'triple' ? 3 : 1;
      kart.pendingItem = null;
      kart.itemTimer = 1.6 + Math.random() * 3.2; // rivals fire on a timer
    }
  }
}

export function spinKartOnce(state, kart, sourceName) {
  if (kart.spinT > 0 || kart.immuneT > 0 || kart.surgeT > 0) return false;
  if (kart.shieldT > 0) {
    kart.shieldT = 0;
    state.banner = { text: kart.name + "'S SHIELD BLOCKED IT!", t: 1.5 };
    state.audio.shieldPop();
    return false;
  }
  kart.spinT = 1.05;
  kart.spinAngle = 0;
  kart.speed *= 0.32;
  kart.drift.active = false;
  kart.drift.charge = 0;
  state.banner = { text: sourceName + ' SPUN ' + kart.name + '!', t: 1.6 };
  if (kart.isPlayer) { state.audio.spinOut(); state.shake = Math.max(state.shake, 0.7); }
  return true;
}

export function useHeldItem(state, kart) {
  if (!kart.item || kart.spinT > 0) return;
  const item = kart.item;
  if (item === 'turbo' || item === 'triple') {
    kart.boostT = Math.max(kart.boostT, 1.55);
    if (kart.isPlayer) state.audio.boostWhoosh();
    kart.itemCount--;
    if (kart.itemCount <= 0) kart.item = null;
  } else if (item === 'shield') {
    kart.shieldT = 9;
    kart.item = null;
    if (kart.isPlayer) state.audio.shieldPop();
  } else if (item === 'oil') {
    state.slicks.push({ dist: kart.dist - 620, x: kart.x, ownerId: kart.id, life: 28, armT: 1.4 });
    kart.item = null;
    if (kart.isPlayer) state.banner = { text: 'OIL SLICK DROPPED!', t: 1.1 };
  } else if (item === 'surge') {
    kart.surgeT = 3.6;
    kart.boostT = Math.max(kart.boostT, 3.6);
    kart.item = null;
    state.banner = { text: kart.name + ' — COMET SURGE!', t: 1.6 };
    if (kart.isPlayer) state.audio.boostWhoosh();
  } else if (item === 'comet') {
    const target = nearestKartAhead(state, kart);
    state.projectiles.push({
      dist: kart.dist + 500, x: kart.x, ownerId: kart.id,
      targetId: target ? target.id : -1, life: 6,
    });
    kart.item = null;
    if (kart.isPlayer) state.audio.cometLaunch();
    state.banner = { text: kart.name + ' FIRED A HOMING COMET!', t: 1.4 };
  }
}

export function nearestKartAhead(state, kart) {
  let best = null;
  let bestGap = Infinity;
  for (const other of state.karts) {
    if (other === kart || other.finished) continue;
    const gap = other.dist - kart.dist;
    if (gap > 200 && gap < 14000 && gap < bestGap) { best = other; bestGap = gap; }
  }
  return best;
}

export function updateProjectilesAndSlicks(state, dt) {
  for (const comet of state.projectiles) {
    comet.life -= dt;
    const target = state.karts[comet.targetId];
    comet.dist += (MAX_SPEED * 1.32) * dt;
    if (target) {
      comet.x += clampNumber(target.x - comet.x, -2.6 * dt, 2.6 * dt);
      if (Math.abs(target.dist - comet.dist) < 460 && Math.abs(target.x - comet.x) < 0.5) {
        spinKartOnce(state, target, 'HOMING COMET');
        comet.life = 0;
        burstParticles(state, comet.dist, comet.x, 'spark');
      }
    }
  }
  state.projectiles = state.projectiles.filter((c) => c.life > 0);

  for (const slick of state.slicks) {
    slick.life -= dt;
    if (slick.armT > 0) slick.armT -= dt;
    for (const kart of state.karts) {
      if (slick.life <= 0 || slick.armT > 0) break;
      if (kart.id === slick.ownerId && slick.life > 24) continue;
      if (Math.abs(kart.dist - slick.dist) < 340 && Math.abs(kart.x - slick.x) < 0.42 && kart.airT <= 0) {
        if (spinKartOnce(state, kart, 'OIL SLICK')) slick.life = 0;
        else if (kart.shieldT <= 0 && kart.surgeT <= 0) slick.life = 0;
      }
    }
  }
  state.slicks = state.slicks.filter((s) => s.life > 0);

  for (const seg of state.track.segments) {
    if (!seg.itemBoxes) continue;
    for (const box of seg.itemBoxes) {
      if (!box.active) {
        box.respawnT -= dt;
        if (box.respawnT <= 0) box.active = true;
      }
    }
  }
}

export function burstParticles(state, dist, x, kind) {
  for (let i = 0; i < 16; i++) {
    state.particles.push({
      kind, dist: dist + (Math.random() - 0.5) * 500,
      x: x + (Math.random() - 0.5) * 0.7,
      life: 0.55, maxLife: 0.55, size: 0.35 + Math.random() * 0.45,
      vx: (Math.random() - 0.5) * 1.6,
    });
  }
}

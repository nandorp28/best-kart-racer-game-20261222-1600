// kart-physics.js — how a kart moves: acceleration, steering, the
// centrifugal push of a bend, grass that slows you, drift-with-intent
// (hold drift through a corner to charge the ember meter, release for a
// boost), slipstream, ramp jumps and kart-to-kart bumps.

import {
  MAX_SPEED, BOOST_SPEED_BONUS, OFFROAD_SPEED_CAP, ACCELERATION,
  BRAKE_POWER, NATURAL_DECEL, clampNumber,
} from './config.js';
import { segmentAtDistance } from './track-layout.js';

export const DRIFT_CHARGE_SMALL = 0.65;  // seconds of drift for a boost
export const DRIFT_CHARGE_BIG = 1.35;    // seconds for the big boost

export function topSpeedForKart(kart) {
  let top = MAX_SPEED * kart.skill;
  if (kart.boostT > 0) top *= 1 + BOOST_SPEED_BONUS;
  if (kart.surgeT > 0) top *= 1.38;
  if (kart.offroad && kart.airT <= 0) top = Math.min(top, MAX_SPEED * OFFROAD_SPEED_CAP);
  if (kart.spinT > 0) top = Math.min(top, MAX_SPEED * 0.16);
  return top;
}

export function isKartOffroad(track, kart) {
  if (Math.abs(kart.x) <= 1.02) return false;
  const seg = segmentAtDistance(track, kart.dist);
  // The dirt cut beside the ember ramp is packed earth, not grass.
  if (seg.isDirtCut && kart.x > 0.5 && kart.x < 1.55) return false;
  return true;
}

export function updatePlayerKart(state, dt, input) {
  const kart = state.player;
  const track = state.track;
  const seg = segmentAtDistance(track, kart.dist);
  const speedFraction = kart.speed / MAX_SPEED;
  kart.offroad = isKartOffroad(track, kart);

  const steering = (input.steerRight ? 1 : 0) - (input.steerLeft ? 1 : 0);
  updateDriftState(state, kart, dt, input, steering, speedFraction);

  const steerRate = (kart.drift.active ? 3.1 : 2.15) * (0.35 + 0.65 * Math.min(1, speedFraction * 1.6));
  kart.x += steering * steerRate * dt * (kart.drift.active ? 1 : Math.min(1, speedFraction + 0.25));
  // The bend itself shoves you toward the outside.
  kart.x -= seg.curve * speedFraction * dt * 0.34;
  kart.x = clampNumber(kart.x, -2.6, 2.6);
  kart.lean = steering * (kart.drift.active ? 1 : 0.55);

  const top = topSpeedForKart(kart);
  if (input.accelerate && kart.spinT <= 0) {
    kart.speed += ACCELERATION * dt * (kart.boostT > 0 || kart.surgeT > 0 ? 1.7 : 1);
  } else if (input.brake) {
    kart.speed -= BRAKE_POWER * dt;
  } else {
    kart.speed -= NATURAL_DECEL * dt;
  }
  if (kart.drift.active) kart.speed -= MAX_SPEED * 0.045 * dt;
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - MAX_SPEED * 0.55 * dt);
  kart.speed = clampNumber(kart.speed, 0, MAX_SPEED * 1.45);

  advanceKartAlongTrack(state, kart, dt);
  updateSlipstream(state, kart, dt);
  emitKartParticles(state, kart, dt);
}

function updateDriftState(state, kart, dt, input, steering, speedFraction) {
  const drift = kart.drift;
  if (!drift.active) {
    if (input.drift && steering !== 0 && speedFraction > 0.52 && kart.spinT <= 0 && kart.airT <= 0) {
      drift.active = true;
      drift.dir = steering;
      drift.charge = 0;
    }
    return;
  }
  drift.charge += dt;
  if (steering !== 0) drift.dir = steering;
  if (!input.drift || speedFraction < 0.3 || kart.spinT > 0) {
    drift.active = false;
    if (drift.charge >= DRIFT_CHARGE_BIG) {
      kart.boostT = Math.max(kart.boostT, 1.7);
      state.banner = { text: 'BIG EMBER BOOST!', t: 1.4 };
      state.audio.boostWhoosh();
    } else if (drift.charge >= DRIFT_CHARGE_SMALL) {
      kart.boostT = Math.max(kart.boostT, 0.95);
      state.banner = { text: 'EMBER BOOST!', t: 1.1 };
      state.audio.boostWhoosh();
    }
    drift.charge = 0;
  }
}

export function advanceKartAlongTrack(state, kart, dt) {
  const before = segmentAtDistance(state.track, kart.dist);
  kart.dist += kart.speed * dt;
  const after = segmentAtDistance(state.track, kart.dist);
  // Ember ramp: hit it fast on the dirt cut and fly the chicane.
  if (after.isRamp && !before.isRamp && kart.x > 0.45 && kart.x < 1.6 &&
      kart.speed > MAX_SPEED * 0.55 && kart.airT <= 0) {
    kart.airT = 1.05;
    kart.boostT = Math.max(kart.boostT, 1.1);
    if (kart.isPlayer) {
      state.banner = { text: 'EMBER RAMP SHORTCUT!', t: 1.8 };
      state.audio.boostWhoosh();
    }
  }
  if (kart.airT > 0) {
    kart.airT -= dt;
    kart.airH = Math.sin(Math.max(0, kart.airT) / 1.05 * Math.PI) * 1.6;
  } else kart.airH = 0;
  if (kart.boostT > 0) kart.boostT -= dt;
  if (kart.shieldT > 0) kart.shieldT -= dt;
  if (kart.surgeT > 0) kart.surgeT -= dt;
  if (kart.spinT > 0) {
    kart.spinT -= dt;
    kart.spinAngle += dt * Math.PI * 2 / 1.05; // exactly one full spin
    if (kart.spinT <= 0) { kart.spinAngle = 0; kart.immuneT = 1.2; }
  }
  if (kart.immuneT > 0) kart.immuneT -= dt;
}

// Sit in a rival's wake for a moment and the air itself pays you back.
export function updateSlipstream(state, kart, dt) {
  let inWake = false;
  for (const other of state.karts) {
    if (other === kart) continue;
    const gap = other.dist - kart.dist;
    if (gap > 350 && gap < 1500 && Math.abs(other.x - kart.x) < 0.34 && kart.speed > MAX_SPEED * 0.6) {
      inWake = true;
      break;
    }
  }
  if (inWake) {
    kart.slipT += dt;
    if (kart.slipT > 1.15) {
      kart.slipT = 0;
      kart.boostT = Math.max(kart.boostT, 0.85);
      if (kart.isPlayer) {
        state.banner = { text: 'SLIPSTREAM BOOST!', t: 1.2 };
        state.audio.boostWhoosh();
      }
    }
  } else kart.slipT = Math.max(0, kart.slipT - dt * 2);
  kart.inSlipstream = inWake;
}

export function emitKartParticles(state, kart, dt) {
  kart.smokeAcc = (kart.smokeAcc || 0) + dt;
  const wantsSmoke = kart.drift.active && kart.speed > MAX_SPEED * 0.4;
  const wantsDust = kart.offroad && kart.speed > MAX_SPEED * 0.25 && kart.airT <= 0;
  if ((wantsSmoke || wantsDust) && kart.smokeAcc > 0.03) {
    kart.smokeAcc = 0;
    state.particles.push({
      kind: wantsSmoke ? 'smoke' : 'dust',
      dist: kart.dist - 260, x: kart.x + (Math.random() - 0.5) * 0.3,
      life: 0.75, maxLife: 0.75, size: 0.5 + Math.random() * 0.5,
      vx: (Math.random() - 0.5) * 0.4,
    });
  }
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

// Karts are solid: overlapping racers shove each other sideways and the
// slower one keeps most of its speed. A surge kart shoves hardest.
export function resolveKartCollisions(state) {
  const karts = state.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const gap = Math.abs(a.dist - b.dist);
      const side = Math.abs(a.x - b.x);
      if (gap < 420 && side < 0.44 && a.airT <= 0 && b.airT <= 0) {
        const push = (0.44 - side) * 0.5 + 0.01;
        const dir = a.x <= b.x ? -1 : 1;
        const aWeight = a.surgeT > 0 ? 0.25 : 1;
        const bWeight = b.surgeT > 0 ? 0.25 : 1;
        a.x += dir * push * aWeight;
        b.x -= dir * push * bWeight;
        const slower = Math.min(a.speed, b.speed);
        const faster = Math.max(a.speed, b.speed);
        if (a.speed > b.speed) a.speed = slower + (faster - slower) * 0.55;
        else b.speed = slower + (faster - slower) * 0.55;
        if ((a.isPlayer || b.isPlayer) && state.bumpCooldown <= 0) {
          state.audio.bump();
          state.bumpCooldown = 0.35;
          state.shake = Math.max(state.shake, 0.35);
        }
      }
    }
  }
}

// race-state.js — the race itself: the starting grid, the countdown,
// lap and position tracking, the finish and the cup standings across all
// three circuits. One update function steps every kart, item and timer.

import { RACERS, TOTAL_LAPS, CUP_POINTS, MAX_SPEED } from './config.js';
import { buildTrack } from './track-layout.js';
import { updatePlayerKart, resolveKartCollisions } from './kart-physics.js';
import { updateRivalKart, driveKartWithAi } from './rival-ai.js';
import {
  checkItemBoxPickups, updateItemRoulette, updateProjectilesAndSlicks, useHeldItem,
} from './item-system.js';

export function makeKart(racer, id) {
  return {
    id, name: racer.name, kartColor: racer.kart, helmet: racer.helmet,
    suit: racer.suit, skill: racer.skill, isPlayer: id === 0,
    dist: 0, x: 0, speed: 0, lean: 0, position: id + 1,
    lap: 1, lapStartTime: 0, bestLap: null, lastLap: null,
    finished: false, finishTime: null, finishPlace: null,
    item: null, itemCount: 0, pendingItem: null, rouletteT: 0, rouletteIcon: 'turbo',
    itemTimer: 0, itemHunger: 0.4 + ((id * 37) % 10) / 14,
    laneBias: ((id * 53) % 10 - 5) / 22,
    boostT: 0, shieldT: 0, surgeT: 0, spinT: 0, spinAngle: 0, immuneT: 0,
    drift: { active: false, dir: 1, charge: 0 },
    airT: 0, airH: 0, slipT: 0, inSlipstream: false, offroad: false, smokeAcc: 0,
  };
}

// Eight karts on the grid, two abreast, player at the back in eighth so
// every race is a charge through the field.
export function placeKartsOnGrid(state) {
  const order = [1, 2, 3, 4, 5, 6, 7, 0]; // rival ids front to back, player last
  order.forEach((kartId, slot) => {
    const kart = state.karts[kartId];
    const row = Math.floor(slot / 2);
    kart.dist = -900 - row * 1050 - (kartId === 0 ? 1150 : 0);
    kart.x = slot % 2 === 0 ? -0.58 : 0.58;
    kart.speed = 0;
    kart.position = slot + 1;
  });
}

export function createRaceState(audio, trackIndex, cup) {
  const track = buildTrack(trackIndex);
  const state = {
    audio, track, trackIndex,
    screen: 'title', // title | countdown | race | paused | finished
    karts: RACERS.map((racer, id) => makeKart(racer, id)),
    time: 0, raceTime: 0, countdownT: 0, countdownShown: 4,
    banner: { text: '', t: 0 }, shake: 0, bumpCooldown: 0,
    particles: [], projectiles: [], slicks: [], confetti: [],
    standings: [], finishOrder: [], playerFinishDelay: -1,
    cup: cup || { active: false, raceIndex: 0, points: RACERS.map(() => 0) },
    selectedTrack: trackIndex, autopilot: false, shotName: null,
    itemKeyWasDown: false, cornerToast: { text: '', t: 0 }, lastCornerIndex: -1,
  };
  state.player = state.karts[0];
  placeKartsOnGrid(state);
  updateStandings(state);
  return state;
}

export function startCountdown(state) {
  placeKartsOnGrid(state);
  for (const kart of state.karts) {
    kart.item = null; kart.boostT = 0; kart.shieldT = 0; kart.surgeT = 0;
    kart.spinT = 0; kart.finished = false; kart.finishTime = null;
    kart.lap = 1; kart.bestLap = null; kart.lastLap = null; kart.lapStartTime = 0;
  }
  state.particles = []; state.projectiles = []; state.slicks = [];
  state.finishOrder = []; state.raceTime = 0; state.playerFinishDelay = -1;
  state.screen = 'countdown';
  state.countdownT = 3.6;
  state.countdownShown = 4;
  state.banner = { text: state.track.meta.name + ' — 3 LAPS', t: 2.4 };
}

export function updateStandings(state) {
  state.standings = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishPlace - b.finishPlace;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
  state.standings.forEach((kart, i) => { kart.position = i + 1; });
}

function trackLapCrossings(state, kart) {
  const lapDistance = state.track.length;
  const lapNow = Math.floor(kart.dist / lapDistance) + 1;
  if (lapNow > kart.lap && kart.dist > 0) {
    const lapTime = state.raceTime - kart.lapStartTime;
    if (kart.lap >= 1 && lapTime > 5) {
      kart.lastLap = lapTime;
      if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
    }
    kart.lapStartTime = state.raceTime;
    kart.lap = lapNow;
    if (kart.isPlayer && lapNow <= TOTAL_LAPS) {
      const finalLap = lapNow === TOTAL_LAPS;
      state.banner = { text: finalLap ? 'FINAL LAP!' : 'LAP ' + lapNow + ' / ' + TOTAL_LAPS, t: 1.8 };
      state.audio.lapChime(finalLap);
    }
  }
  if (!kart.finished && kart.dist >= TOTAL_LAPS * lapDistance) {
    kart.finished = true;
    kart.finishTime = state.raceTime;
    kart.finishPlace = state.finishOrder.length + 1;
    state.finishOrder.push(kart.id);
    if (kart.isPlayer) {
      state.playerFinishDelay = 1.6;
      state.banner = { text: kart.finishPlace === 1 ? 'YOU WIN!' : 'FINISHED ' + ordinal(kart.finishPlace) + '!', t: 2.6 };
      state.audio.finishFanfare();
      launchConfetti(state);
    }
  }
}

export function ordinal(n) {
  return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
}

export function launchConfetti(state) {
  const colors = ['#ff7a1a', '#ffd23e', '#38bdf8', '#4ade80', '#f43f5e', '#a855f7'];
  for (let i = 0; i < 180; i++) {
    state.confetti.push({
      x: Math.random() * 1280, y: -30 - Math.random() * 420,
      vx: (Math.random() - 0.5) * 90, vy: 130 + Math.random() * 190,
      size: 6 + Math.random() * 8, rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 9, color: colors[i % colors.length],
    });
  }
}

export function awardCupPoints(state) {
  if (!state.cup.active) return;
  updateStandings(state);
  state.standings.forEach((kart, i) => {
    state.cup.points[kart.id] += CUP_POINTS[i];
  });
}

export function cupStandings(state) {
  return state.karts
    .map((kart) => ({ kart, points: state.cup.points[kart.id] }))
    .sort((a, b) => b.points - a.points);
}

export function updateRace(state, dt, input) {
  state.time += dt;
  if (state.banner.t > 0) state.banner.t -= dt;
  if (state.cornerToast.t > 0) state.cornerToast.t -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 1.6);
  if (state.bumpCooldown > 0) state.bumpCooldown -= dt;
  updateParticlesAndConfetti(state, dt);

  if (state.screen === 'countdown') {
    state.countdownT -= dt;
    const shown = Math.ceil(state.countdownT - 0.6);
    if (shown !== state.countdownShown && shown >= 0) {
      state.countdownShown = shown;
      state.audio.countdownBeep(shown === 0);
    }
    if (state.countdownT <= 0.6 && state.screen === 'countdown') {
      state.screen = 'race';
      state.banner = { text: 'GO!', t: 1.0 };
    }
    return;
  }
  if (state.screen !== 'race' && state.screen !== 'finished') return;

  state.raceTime += dt;
  const playerDrives = !state.player.finished && !state.autopilot;
  if (playerDrives) updatePlayerKart(state, dt, input);
  else driveKartWithAi(state, state.player, dt);
  for (const kart of state.karts) {
    if (!kart.isPlayer) updateRivalKart(state, kart, dt);
  }
  resolveKartCollisions(state);

  if (input.useItem && !state.itemKeyWasDown && playerDrives) useHeldItem(state, state.player);
  state.itemKeyWasDown = input.useItem;

  for (const kart of state.karts) {
    checkItemBoxPickups(state, kart);
    updateItemRoulette(state, kart, dt);
    trackLapCrossings(state, kart);
  }
  updateProjectilesAndSlicks(state, dt);
  updateStandings(state);
  announceNamedCorner(state);

  if (state.playerFinishDelay > 0) {
    state.playerFinishDelay -= dt;
    if (state.playerFinishDelay <= 0 && state.screen === 'race') {
      state.screen = 'finished';
      awardCupPoints(state);
    }
  }
  // Everyone home: close the race even if the player is still rolling.
  if (state.finishOrder.length >= state.karts.length && state.screen === 'race') {
    state.screen = 'finished';
    awardCupPoints(state);
  }
}

function announceNamedCorner(state) {
  const segIndex = Math.floor(state.player.dist / 200) % state.track.count;
  for (const corner of state.track.corners) {
    if (Math.abs(((segIndex - corner.segment) % state.track.count + state.track.count) % state.track.count) < 2 &&
        state.lastCornerIndex !== corner.segment) {
      state.lastCornerIndex = corner.segment;
      state.cornerToast = { text: corner.name, t: 2.2 };
    }
  }
}

function updateParticlesAndConfetti(state, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += (p.vx || 0) * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const c of state.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    if (c.y > 760) { c.y = -20; c.x = Math.random() * 1280; }
  }
}

export function playerSpeedKmh(state) {
  return Math.round(state.player.speed / MAX_SPEED * 168);
}

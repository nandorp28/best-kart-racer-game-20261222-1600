// shot-scenes.js — deterministic race moments for screenshots, reached
// with ?shot=cover|grid|items|finish. Each scene arranges real karts,
// items and timers on the real track and renders through the exact same
// code path as gameplay; nothing is composited or faked in an editor.

import { MAX_SPEED, TOTAL_LAPS } from './config.js';
import { placeKartsOnGrid, updateStandings, launchConfetti } from './race-state.js';

function setKart(state, id, dist, x, speedFraction) {
  const kart = state.karts[id];
  kart.dist = dist;
  kart.x = x;
  kart.speed = MAX_SPEED * speedFraction;
  return kart;
}

function arrangeStandings(state, orderIds) {
  state.standings = orderIds.map((id) => state.karts[id]);
  state.standings.forEach((kart, i) => { kart.position = i + 1; });
}

function scatterSmoke(state, behindDist, x) {
  for (let i = 0; i < 14; i++) {
    state.particles.push({
      kind: 'smoke', dist: behindDist - i * 130,
      x: x + ((i * 37) % 10 - 5) / 16,
      life: 0.75 - i * 0.035, maxLife: 0.75,
      size: 0.55 + i * 0.05, vx: 0,
    });
  }
}

// Cover: final lap, second place, drifting on boost toward the finish
// gantry with the leader ahead, a rival alongside and item boxes in
// reach — the whole game in one frame.
export function applyCoverScene(state) {
  const L = state.track.length;
  state.screen = 'race';
  state.time = 12.34;
  state.raceTime = 79.4;
  const playerDist = TOTAL_LAPS * L - 12500;
  const player = setKart(state, 0, playerDist, 0.22, 0.99);
  player.lap = 3;
  player.bestLap = 26.2;
  player.boostT = 1.2;
  player.drift = { active: true, dir: 1, charge: 1.02 };
  player.item = 'comet';
  player.itemCount = 1;
  setKart(state, 1, playerDist + 3400, -0.35, 0.96);  // KIRA, the leader
  setKart(state, 2, playerDist + 1750, 0.95, 0.97);   // BORO alongside
  setKart(state, 3, playerDist - 1500, 0.55, 0.94);
  setKart(state, 4, playerDist - 2900, -0.45, 0.93);
  setKart(state, 5, playerDist - 4300, 0.25, 0.92);
  setKart(state, 6, playerDist - 5800, -0.65, 0.91);
  setKart(state, 7, playerDist - 7300, 0.45, 0.90);
  state.karts.forEach((kart) => { kart.lap = 3; });
  arrangeStandings(state, [1, 0, 2, 3, 4, 5, 6, 7]);
  state.banner = { text: 'FINAL STRETCH — CATCH KIRA!', t: 2 };
  scatterSmoke(state, playerDist + 900, -0.7);
}

// Grid: eight distinct karts under the gantry, countdown running.
export function applyGridScene(state) {
  state.screen = 'countdown';
  state.time = 4.2;
  state.raceTime = 0;
  state.countdownT = 3.55;
  state.countdownShown = 3;
  placeKartsOnGrid(state);
  updateStandings(state);
  state.banner = { text: '', t: 0 };
}

// Items: the homing comet has just spun the leader exactly once, item
// boxes float ahead, an oil slick waits on the racing line and the
// player holds a bubble shield.
export function applyItemsScene(state) {
  const L = state.track.length;
  state.screen = 'race';
  state.time = 9.87;
  state.raceTime = 41.6;
  const playerDist = L + L * 0.505;
  const player = setKart(state, 0, playerDist, -0.12, 0.94);
  player.lap = 2;
  player.bestLap = 27.8;
  player.item = 'shield';
  player.itemCount = 1;
  const kira = setKart(state, 1, playerDist + 2700, 0.88, 0.35);
  kira.spinT = 0.62;
  kira.spinAngle = 2.4;
  setKart(state, 2, playerDist + 4700, -0.55, 0.95);  // BORO escapes ahead
  setKart(state, 3, playerDist - 1300, 0.6, 0.93);
  setKart(state, 4, playerDist - 2700, -0.5, 0.92);
  setKart(state, 5, playerDist - 4100, 0.3, 0.91);
  setKart(state, 6, playerDist - 5600, -0.7, 0.90);
  setKart(state, 7, playerDist - 7000, 0.5, 0.89);
  state.karts.forEach((kart) => { kart.lap = 2; });
  arrangeStandings(state, [2, 1, 0, 3, 4, 5, 6, 7]);
  state.projectiles = [{ dist: playerDist + 2320, x: 0.74, ownerId: 0, targetId: 1, life: 3 }];
  state.slicks = [{ dist: playerDist + 1900, x: -0.62, ownerId: 2, life: 20, armT: 0 }];
  state.banner = { text: 'HOMING COMET SPUN KIRA!', t: 2 };
}

// Finish: crossing the line first under confetti, full standings up.
export function applyFinishScene(state) {
  const L = state.track.length;
  state.screen = 'finished';
  state.time = 15.5;
  state.raceTime = 84.7;
  const playerDist = TOTAL_LAPS * L - 420;
  const player = setKart(state, 0, playerDist, 0.05, 0.97);
  player.lap = 3;
  player.bestLap = 26.9;
  player.boostT = 0.8;
  player.finished = true;
  player.finishTime = 84.7;
  player.finishPlace = 1;
  const gaps = [1.8, 3.4, 5.1, 7.9, 10.6, 14.2, 18.5];
  for (let id = 1; id < 8; id++) {
    const kart = setKart(state, id, playerDist - 900 - id * 850, ((id * 41) % 10 - 5) / 8, 0.9);
    kart.lap = 3;
    kart.finished = true;
    kart.finishTime = 84.7 + gaps[id - 1];
    kart.finishPlace = id + 1;
  }
  arrangeStandings(state, [0, 1, 2, 3, 4, 5, 6, 7]);
  state.banner = { text: '', t: 0 };
  launchConfetti(state);
  state.confetti.forEach((c, i) => {
    c.x = (i * 173) % 1280;
    c.y = (i * 97) % 620;
  });
}

export function applyShotScene(state, name) {
  if (name === 'cover') applyCoverScene(state);
  else if (name === 'grid') applyGridScene(state);
  else if (name === 'items') applyItemsScene(state);
  else if (name === 'finish') applyFinishScene(state);
  else return false;
  state.shotName = name;
  return true;
}

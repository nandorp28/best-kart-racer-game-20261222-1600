// main.js — boots Emberdrift Kart Cup: wires input, audio, race state
// and the renderers into one fixed-step loop, routes title / pause /
// finish buttons, runs the attract-mode demo behind the title, and
// handles the ?shot= screenshot scenes and ?auto=1 autopilot check.

import { VIEW_WIDTH as W, VIEW_HEIGHT as H, RACERS } from './config.js';
import { createAudioEngine } from './audio-engine.js';
import { createInputControls } from './input-controls.js';
import { createRaceState, startCountdown, updateRace, updateStandings } from './race-state.js';
import { updateRivalKart } from './rival-ai.js';
import { resolveKartCollisions } from './kart-physics.js';
import { segmentAtDistance } from './track-layout.js';
import {
  projectTrackSegments, drawSkyAndHills, drawRoadSurface, drawRoadsideAndRacers,
} from './render-road.js';
import { drawKartRear } from './render-karts.js';
import {
  drawRaceHud, drawTitleScreen, drawPauseCard, drawFinishStandings,
  drawConfetti, drawCornerButtons,
} from './render-hud.js';
import { applyShotScene } from './shot-scenes.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const summaryEl = document.getElementById('state-summary');
const audio = createAudioEngine();
const input = createInputControls(canvas, W, H);
const params = new URLSearchParams(window.location.search);

let state = createRaceState(audio, 0, null);
state.skyOffset = 0;
seedAttractMode(state);

const shotName = params.get('shot');
const frozenShot = shotName ? applyShotScene(state, shotName) : false;
if (params.get('auto') === '1') {
  state.autopilot = true;
  startCountdown(state);
  state.countdownT = 0.61;
}
const timeScale = Math.max(1, Math.min(24, Number(params.get('speed') || 1)));

function seedAttractMode(s) {
  s.karts.forEach((kart, i) => {
    kart.dist = 3000 + i * 2600;
    kart.x = ((i * 37) % 10 - 5) / 9;
    kart.speed = 8200;
  });
  updateStandings(s);
}

function loadTrack(trackIndex, cup) {
  const selected = state ? state.selectedTrack : trackIndex;
  state = createRaceState(audio, trackIndex, cup);
  state.skyOffset = 0;
  state.selectedTrack = selected;
  seedAttractMode(state);
}

function beginRace() {
  audio.unlock();
  audio.startMusic();
  startCountdown(state);
}

function handlePress(press) {
  audio.unlock();
  if (press === 'm') { audio.setMuted(!audio.isMuted()); return; }
  if (press === 'p' || press === 'button:pause') {
    if (state.screen === 'race') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'race';
    return;
  }
  if (press === 'button:mute') { audio.setMuted(!audio.isMuted()); return; }
  if (press.startsWith('button:track:')) {
    const index = Number(press.split(':')[2]);
    state.selectedTrack = index;
    loadTrack(index, state.cup);
    state.selectedTrack = index;
    return;
  }
  switch (press) {
    case 'button:race':
      state.cup = { active: false, raceIndex: 0, points: RACERS.map(() => 0) };
      beginRace();
      break;
    case 'button:cup': {
      const cup = { active: true, raceIndex: 0, points: RACERS.map(() => 0) };
      loadTrack(0, cup);
      state.selectedTrack = 0;
      beginRace();
      break;
    }
    case 'button:resume':
      state.screen = 'race';
      break;
    case 'button:restart':
      beginRace();
      break;
    case 'button:next':
      if (state.cup.active && state.cup.raceIndex < 2) {
        state.cup.raceIndex++;
        loadTrack(state.cup.raceIndex, state.cup);
      }
      beginRace();
      break;
    case 'button:title':
      loadTrack(state.selectedTrack, { active: false, raceIndex: 0, points: RACERS.map(() => 0) });
      state.screen = 'title';
      break;
    case 'enter':
      if (state.screen === 'title') { state.cup.active = false; beginRace(); }
      else if (state.screen === 'finished') handlePress('button:next');
      break;
  }
}

function tickAttractMode(dt) {
  state.time += dt;
  for (const kart of state.karts) updateRivalKart(state, kart, dt);
  resolveKartCollisions(state);
  updateStandings(state);
}

function tick(dt) {
  for (const press of input.takePresses()) handlePress(press);
  if (state.screen === 'title') tickAttractMode(dt);
  else if (state.screen !== 'paused') updateRace(state, dt, input.readDrivingInput());
  const seg = segmentAtDistance(state.track, state.player.dist);
  state.skyOffset += seg.curve * (state.player.speed / 12400) * dt * 260;
  audio.updateEngine(
    state.player.speed / 12400,
    state.player.drift.active,
    state.screen === 'race' || state.screen === 'countdown',
  );
}

function drawPlayerKart() {
  const player = state.player;
  const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 22 : 0;
  const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 14 : 0;
  const driftShift = player.drift.active ? -player.drift.dir * 46 : 0;
  const cx = W / 2 + 58 + (player.lean || 0) * 34 + driftShift + shakeX;
  const baseY = H - 72 + shakeY;
  if (player.drift.active) drawDriftSmokePuffs(cx, baseY);
  if (player.inSlipstream) drawSlipstreamLines(cx, baseY);
  drawKartRear(ctx, cx, baseY, 352, player, state.time, true);
}

function drawDriftSmokePuffs(cx, baseY) {
  ctx.save();
  for (let i = 0; i < 9; i++) {
    const t = (state.time * 2.6 + i / 9) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    const px = cx + side * (150 + t * 130) + Math.sin(i * 7.3) * 26;
    const py = baseY - 26 - t * 74;
    ctx.fillStyle = 'rgba(240,244,248,' + (0.5 * (1 - t)) + ')';
    ctx.beginPath();
    ctx.arc(px, py, 26 + t * 52, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSlipstreamLines(cx, baseY) {
  ctx.save();
  ctx.strokeStyle = 'rgba(186,230,253,0.8)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const y = baseY - 90 - i * 34;
    const x0 = cx + side * (230 + (i * 37) % 60);
    ctx.beginPath();
    ctx.moveTo(x0, y);
    ctx.lineTo(x0 + side * 96, y + 12);
    ctx.stroke();
  }
  ctx.restore();
}

function render() {
  projectTrackSegments(state);
  drawSkyAndHills(ctx, state);
  drawRoadSurface(ctx, state);
  drawRoadsideAndRacers(ctx, state);
  drawPlayerKart();
  let buttons = [];
  if (state.screen === 'title') {
    buttons = drawTitleScreen(ctx, state);
  } else if (state.screen === 'finished') {
    drawConfetti(ctx, state);
    buttons = drawFinishStandings(ctx, state);
  } else {
    drawRaceHud(ctx, state);
    if (state.screen === 'paused') buttons = drawPauseCard(ctx, state);
  }
  if (state.screen !== 'title') buttons = buttons.concat(drawCornerButtons(ctx, state));
  input.registerButtons(buttons);
}

let frameCount = 0;
function publishStateSummary() {
  const player = state.player;
  const summary = {
    screen: state.screen,
    track: state.track.meta.name,
    position: player.position,
    lap: player.lap,
    raceTime: Math.round(state.raceTime * 10) / 10,
    playerDist: Math.round(player.dist),
    trackLength: state.track.length,
    finished: state.finishOrder.length,
    playerFinished: player.finished,
    playerPlace: player.finishPlace,
    bestLap: player.bestLap,
    item: player.item,
  };
  summaryEl.textContent = JSON.stringify(summary);
  window.__emberdrift = summary;
}

let lastTimestamp = performance.now();
function frame(now) {
  const elapsed = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!frozenShot) {
    const steps = Math.round(timeScale);
    for (let i = 0; i < steps; i++) tick(elapsed);
  }
  render();
  frameCount++;
  if (frameCount % 20 === 0 || frozenShot) publishStateSummary();
  requestAnimationFrame(frame);
}
publishStateSummary();
requestAnimationFrame(frame);

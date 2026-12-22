// track-layout.js — builds the three circuits of the cup as lists of road
// segments: curves, hills, named corners, item rows, the ember-ramp
// shortcut, scenery placement and the minimap outline.

import { SEGMENT_LENGTH, makeSeededRandom } from './config.js';

// Section shorthand: [kind, lengthInSegments, curve, hillHeight]
// kind: 'straight' | 'curve' | 'hill' | 's' (S-curves). Six named corners
// per circuit, eighteen across the cup.
export const TRACKS = [
  {
    name: 'EMBER COAST',
    subtitle: 'Sunset cliffs · ramp shortcut at Gullwing',
    sky: ['#2b1055', '#7597de', '#ff9a5a', '#ffd29d'],
    sun: '#fff3b0', fog: '#f2a56b',
    grass: ['#3f9e4d', '#358a41'], sand: '#e8c97a',
    road: ['#4b4f57', '#454951'], rumble: ['#e63946', '#f8f9fa'],
    lane: '#f8f9fa', hillFar: '#5b4a8a', hillNear: '#2f6b3a',
    corners: ['Lantern Bend', 'Gullwing', 'Cinder Hairpin', 'Saltpan Sweep', 'Ember Esses', 'Harbour Straight'],
    sections: [
      ['straight', 42, 0, 0], ['curve', 52, 2.2, 900], ['straight', 30, 0, -500],
      ['curve', 58, -3.4, 1400], ['hill', 40, 0.8, 1600], ['s', 64, 3.0, -1200],
      ['curve', 54, 4.2, -800], ['straight', 34, 0, 300], ['curve', 50, -2.4, 700],
      ['s', 56, 2.6, -900], ['straight', 44, 0, -1500],
    ],
  },
  {
    name: 'PINEFALL RIDGE',
    subtitle: 'Forest switchbacks · ramp shortcut at Timberline',
    sky: ['#7dd3fc', '#bae6fd', '#e0f2fe', '#fef9c3'],
    sun: '#fffbeb', fog: '#cfe8d8',
    grass: ['#2e7d32', '#276b2b'], sand: '#c9a86a',
    road: ['#51565e', '#4a4f57'], rumble: ['#f59e0b', '#ffffff'],
    lane: '#ffffff', hillFar: '#7ba7bc', hillNear: '#1b4d2e',
    corners: ['Pinegate', 'Timberline', 'Mossy Elbow', 'Falls Leap', 'Rootway Esses', 'Summit Run'],
    sections: [
      ['straight', 36, 0, 0], ['curve', 48, -2.8, 1200], ['s', 60, 3.4, 900],
      ['curve', 62, 4.6, -600], ['hill', 44, -0.6, 1900], ['curve', 50, -4.0, -1500],
      ['straight', 30, 0, -400], ['s', 58, 2.8, 600], ['curve', 52, 3.2, 800],
      ['straight', 40, 0, -2900],
    ],
  },
  {
    name: 'MOONLIT MESA',
    subtitle: 'Night desert · ramp shortcut at Coyote Gap',
    sky: ['#0b0620', '#2a1a5e', '#6d28d9', '#f472b6'],
    sun: '#fef9c3', fog: '#4c1d95',
    grass: ['#7c5a36', '#6e4f2e'], sand: '#d9a05b',
    road: ['#3f3a4d', '#383343'], rumble: ['#22d3ee', '#f8f9fa'],
    lane: '#a5f3fc', hillFar: '#3b2a6b', hillNear: '#54381f',
    corners: ['Coyote Gap', 'Cactus Crown', 'Mirage Bend', 'Starfall Hairpin', 'Dustdevil Esses', 'Moonrise Straight'],
    sections: [
      ['straight', 46, 0, 0], ['curve', 56, 3.0, 700], ['hill', 42, 1.2, 1500],
      ['curve', 60, -4.4, -900], ['s', 62, 3.6, 500], ['straight', 32, 0, -700],
      ['curve', 52, 4.8, 1100], ['curve', 48, -2.6, -1200], ['s', 54, 2.4, -400],
      ['straight', 42, 0, -600],
    ],
  },
];

function easeInOut(a, b, amount) {
  const eased = (1 - Math.cos(amount * Math.PI)) / 2;
  return a + (b - a) * eased;
}

export function buildTrack(trackIndex) {
  const meta = TRACKS[trackIndex];
  const segments = [];
  let lastY = 0;

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n, curve,
      y1: lastY, y2: y,
      sprites: [], itemBoxes: null, cornerName: null,
      isFinishLine: n === 0, isRamp: false, isDirtCut: false,
      p1: { screen: {}, camera: {} }, p2: { screen: {}, camera: {} },
      clip: 0, fog: 0, looped: false, visible: false,
    });
    lastY = y;
  }

  function addRoad(enter, hold, leave, curve, hill) {
    const startY = lastY;
    const endY = startY + hill;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }

  // The section list is one lap's worth of character, laid out three
  // times with the hills balanced to zero so a lap runs about 28
  // seconds and the start/finish seam is level.
  for (let lapPart = 0; lapPart < 3; lapPart++) {
    for (const [kind, length, curve, hill] of meta.sections) {
      if (kind === 'straight') addRoad(length / 3, length / 3, length / 3, 0, hill);
      else if (kind === 'hill') addRoad(length / 3, length / 3, length / 3, curve, hill);
      else if (kind === 's') {
        addRoad(length / 6, length / 6, length / 6, curve, hill / 2);
        addRoad(length / 6, length / 6, length / 6, -curve, hill / 2);
      } else addRoad(length / 4, length / 2, length / 4, curve, hill);
    }
  }

  const count = segments.length;
  const trackLength = count * SEGMENT_LENGTH;
  const random = makeSeededRandom(1234 + trackIndex * 777);

  // Named corners: sign boards where the road really bends.
  const cornerFractions = [0.10, 0.27, 0.44, 0.60, 0.76, 0.90];
  const corners = cornerFractions.map((fraction, i) => {
    const seg = segments[Math.floor(fraction * count) % count];
    seg.cornerName = meta.corners[i];
    seg.sprites.push({ type: 'cornerSign', offset: seg.curve >= 0 ? -1.9 : 1.9, label: meta.corners[i] });
    return { name: meta.corners[i], segment: seg.index };
  });

  // Item rows: five rows of three floating boxes per lap, the last one
  // on the run to the finish line so a final-lap comeback is always on.
  const itemRows = [0.07, 0.32, 0.55, 0.80, 0.975].map((fraction) => {
    const seg = segments[Math.floor(fraction * count) % count];
    seg.itemBoxes = [-0.66, 0, 0.66].map((x) => ({ x, active: true, respawnT: 0 }));
    return seg.index;
  });

  // The ember ramp: a dirt cut on the outside of the second corner. Take
  // the ramp at speed and you fly the chicane; signs point the way for
  // racers who go looking.
  const rampIndex = Math.floor(0.30 * count);
  for (let n = -14; n <= 2; n++) {
    const seg = segments[(rampIndex + n + count) % count];
    seg.isDirtCut = true;
    if (n === 0) { seg.isRamp = true; seg.sprites.push({ type: 'ramp', offset: 1.05 }); }
    if (n === -14) seg.sprites.push({ type: 'shortcutSign', offset: 1.75 });
    if (n % 4 === 0 && n < 0) seg.sprites.push({ type: 'cone', offset: 1.45 });
  }

  // Scenery: grandstands and banners at the start, trees and rocks
  // everywhere, cones guarding the sharpest bends, lamps after dark.
  for (let n = 0; n < count; n++) {
    const seg = segments[n];
    if (n >= 6 && n <= 42 && n % 12 === 0) {
      seg.sprites.push({ type: 'grandstand', offset: -4.5 });
      seg.sprites.push({ type: 'grandstand', offset: 4.5 });
    }
    if (n % 46 === 20) seg.sprites.push({ type: 'banner', offset: random() > 0.5 ? -2.6 : 2.6 });
    if (n % 3 === 0) {
      const side = random() > 0.5 ? 1 : -1;
      seg.sprites.push({ type: trackIndex === 2 ? 'cactus' : 'tree', offset: side * (2.1 + random() * 2.4), scale: 0.8 + random() * 0.9 });
    }
    if (n % 7 === 3) seg.sprites.push({ type: 'rock', offset: (random() > 0.5 ? 1 : -1) * (1.7 + random() * 1.6) });
    if (Math.abs(seg.curve) > 3.2 && n % 4 === 0) {
      seg.sprites.push({ type: 'cone', offset: seg.curve > 0 ? -1.25 : 1.25 });
    }
    if (trackIndex === 2 && n % 10 === 0) {
      seg.sprites.push({ type: 'lamp', offset: -1.55 });
      seg.sprites.push({ type: 'lamp', offset: 1.55 });
    }
  }
  segments[2].sprites.push({ type: 'gantry', offset: 0 });

  return {
    meta, index: trackIndex, segments, count, length: trackLength,
    corners, itemRows, rampIndex,
    minimap: buildMinimapOutline(segments, trackIndex),
  };
}

// A smooth closed circuit outline for the minimap: a polar loop whose
// lobes are seeded per circuit, so each track has its own readable
// shape and kart dots travel it by lap fraction.
export function buildMinimapOutline(segments, trackIndex) {
  const seed = (trackIndex || 0) * 2.39;
  const points = [];
  const steps = segments.length;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2 - Math.PI / 2;
    const radius = 1
      + 0.30 * Math.sin(3 * t + seed)
      + 0.17 * Math.sin(5 * t + seed * 1.7)
      + 0.11 * Math.cos(2 * t + seed * 0.6);
    const x = Math.cos(t) * radius;
    const y = Math.sin(t) * radius * 0.8;
    points.push({ x, y });
    minX = Math.min(minX, x); maxX = Math.max(maxX, x);
    minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return points.map((p) => ({
    x: (p.x - minX) / (maxX - minX), y: (p.y - minY) / (maxY - minY), w: 1, h: 1,
  }));
}

export function segmentAtDistance(track, distance) {
  const n = track.count;
  const index = ((Math.floor(distance / SEGMENT_LENGTH) % n) + n) % n;
  return track.segments[index];
}

export function segmentAheadOf(track, segment, steps) {
  return track.segments[(segment.index + steps) % track.count];
}

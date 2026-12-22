// config.js — every shared constant of Emberdrift Kart Cup in one place:
// canvas size, road geometry, kart speeds, the eight racers, the six
// comeback items and the three circuits of the cup.

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

export const SEGMENT_LENGTH = 200;      // world units per road segment
export const RUMBLE_LENGTH = 3;         // segments per red/white edge stripe
export const ROAD_HALF_WIDTH = 2000;    // world units from centre to edge
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;       // 1 / tan(fieldOfView / 2)
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const DRAW_DISTANCE = 150;       // segments drawn ahead of the camera
export const FOG_DENSITY = 4.2;

export const MAX_SPEED = 12400;         // world units per second, flat out
export const BOOST_SPEED_BONUS = 0.30;  // ember boost adds +30% top speed
export const OFFROAD_SPEED_CAP = 0.42;  // grass and sand bite hard
export const ACCELERATION = MAX_SPEED / 4.2;
export const BRAKE_POWER = MAX_SPEED / 1.1;
export const NATURAL_DECEL = MAX_SPEED / 7;
export const TOTAL_LAPS = 3;
export const KART_COUNT = 8;

// The eight racers of the cup. The player is YOU in ember orange; the seven
// rivals each own a colour, a helmet and a driving temperament (skill).
export const RACERS = [
  { name: 'YOU',   kart: '#ff7a1a', helmet: '#ffd23e', suit: '#c2410c', skill: 1.00 },
  { name: 'KIRA',  kart: '#e11d48', helmet: '#ffffff', suit: '#881337', skill: 0.985 },
  { name: 'BORO',  kart: '#2563eb', helmet: '#facc15', suit: '#1e3a8a', skill: 0.975 },
  { name: 'MINTA', kart: '#10b981', helmet: '#064e3b', suit: '#065f46', skill: 0.965 },
  { name: 'PICO',  kart: '#a855f7', helmet: '#fde68a', suit: '#581c87', skill: 0.955 },
  { name: 'SABLE', kart: '#111827', helmet: '#f43f5e', suit: '#374151', skill: 0.945 },
  { name: 'WREN',  kart: '#f59e0b', helmet: '#0ea5e9', suit: '#92400e', skill: 0.935 },
  { name: 'OTTO',  kart: '#06b6d4', helmet: '#fef3c7', suit: '#155e75', skill: 0.925 },
];

// Six original comeback items. Weights shift with race position in
// item-system.js: leaders defend, tail-enders get the big swings.
export const ITEMS = {
  turbo:  { id: 'turbo',  name: 'EMBER TURBO',  icon: '»',  color: '#ff7a1a', blurb: 'Instant boost' },
  triple: { id: 'triple', name: 'TRIPLE EMBER', icon: '»»', color: '#f43f5e', blurb: 'Three boosts' },
  comet:  { id: 'comet',  name: 'HOMING COMET', icon: '☄',  color: '#38bdf8', blurb: 'Spins the kart ahead, once' },
  shield: { id: 'shield', name: 'BUBBLE SHIELD', icon: '◎', color: '#4ade80', blurb: 'Blocks one hit' },
  oil:    { id: 'oil',    name: 'OIL SLICK',    icon: '●',  color: '#a78bfa', blurb: 'Drop it behind you' },
  surge:  { id: 'surge',  name: 'COMET SURGE',  icon: '★',  color: '#fde047', blurb: 'Last-place rocket ride' },
};
export const ITEM_IDS = Object.keys(ITEMS);

// Cup points for places 1..8 across the three circuits.
export const CUP_POINTS = [12, 9, 7, 5, 4, 3, 2, 1];

export function clampNumber(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function lerpNumber(from, to, amount) {
  return from + (to - from) * amount;
}

export function formatRaceTime(seconds) {
  if (!isFinite(seconds) || seconds === null || seconds === undefined) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const tenth = Math.floor((rest - whole) * 10);
  return minutes + ':' + String(whole).padStart(2, '0') + '.' + tenth;
}

// Deterministic seeded random so scenery and shot scenes never change.
export function makeSeededRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

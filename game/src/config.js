// Turbo Tumble Kart GP — shared constants, the eight racers, the item table
// and the two circuits. Everything here is original: names, colours, items.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per rumble-strip stripe
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1420;           // camera height above the road
export const CAM_DEPTH = 0.84;       // pseudo-3D projection depth
export const DRAW_DIST = 110;        // segments drawn ahead
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const MAX_SPEED = SEG_LEN * 62;      // world units / second
export const TOTAL_LAPS = 3;
export const CENTRIFUGAL = 0.31;

// The grid: you are Pip, in the red kart. Seven rivals with their own pace,
// aggression and favourite racing line, so no two races unfold alike.
export const RACERS = [
  { name: 'Pip',    color: '#e63b2e', dark: '#9c1f16', helmet: '#ffd23e', skill: 1.00, line: 0.0 },
  { name: 'Zola',   color: '#7b3fe4', dark: '#4b2391', helmet: '#2ee6c8', skill: 0.995, line: -0.35 },
  { name: 'Bram',   color: '#1f9d55', dark: '#116636', helmet: '#ffffff', skill: 0.985, line: 0.4 },
  { name: 'Mika',   color: '#ff8a1e', dark: '#b85a05', helmet: '#26348a', skill: 0.99, line: -0.55 },
  { name: 'Noor',   color: '#1299c9', dark: '#0a5f7d', helmet: '#ff5d8f', skill: 0.978, line: 0.25 },
  { name: 'Felix',  color: '#f2c230', dark: '#b8890f', helmet: '#e63b2e', skill: 0.982, line: -0.2 },
  { name: 'Runa',   color: '#ff5d8f', dark: '#b92c5b', helmet: '#7b3fe4', skill: 0.972, line: 0.55 },
  { name: 'Otto',   color: '#4a5568', dark: '#2b323d', helmet: '#8be04e', skill: 0.965, line: -0.45 },
];

// Items read at a glance before they hit: a chili is speed, a bubble is a
// shield, a bee hunts the kart ahead, oil waits behind you, a star does all.
export const ITEMS = {
  chili:  { label: 'Chili Boost',  icon: '🌶', blurb: 'Blast of speed' },
  bubble: { label: 'Bubble Shield', icon: '🫧', blurb: 'Blocks one hit' },
  bee:    { label: 'Homing Bee',   icon: '🐝', blurb: 'Stings the kart ahead' },
  oil:    { label: 'Oil Slick',    icon: '🛢', blurb: 'Dropped behind you' },
  star:   { label: 'Golden Star',  icon: '⭐', blurb: 'Fast + untouchable' },
};

// Comeback table: the further back you are, the stronger the draw.
export function drawItem(position, rng) {
  const r = rng();
  if (position <= 2) return r < 0.45 ? 'oil' : r < 0.8 ? 'bubble' : 'chili';
  if (position <= 5) return r < 0.4 ? 'chili' : r < 0.65 ? 'bee' : r < 0.85 ? 'bubble' : 'oil';
  return r < 0.35 ? 'star' : r < 0.7 ? 'chili' : 'bee';
}

export const TRACKS = [
  {
    id: 'bay',
    name: 'Sunny Bay GP',
    tag: 'Sea breeze, a grandstand, and a dirt shortcut past the palms',
    sky: ['#3aa7e8', '#8fd4f7', '#d8f3ff'],
    sun: '#fff3b0',
    hillsFar: '#5b9e6e',
    hillsNear: '#3e7d4e',
    grassA: '#58b368', grassB: '#4da65c',
    roadA: '#5b5f6b', roadB: '#545862',
    rumbleA: '#f4f4f4', rumbleB: '#e63b2e',
    lane: '#ffffff',
    dirt: '#c9a35f',
    sea: '#1e8fc9',
    scenery: 'bay',
  },
  {
    id: 'canyon',
    name: 'Sunset Canyon',
    tag: 'Red rock, cacti, and a hairpin that rewards a brave drift',
    sky: ['#7b3f8c', '#e86a4e', '#ffc46b'],
    sun: '#ffe9a8',
    hillsFar: '#9c4a3c',
    hillsNear: '#7c3628',
    grassA: '#d99a55', grassB: '#cf8c47',
    roadA: '#6b5a52', roadB: '#63534c',
    rumbleA: '#ffe9c9', rumbleB: '#c94f2e',
    lane: '#ffe9c9',
    dirt: '#b57a3e',
    sea: '#e86a4e',
    scenery: 'canyon',
  },
];

export const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const h1 = (w1 * pct) / 2, h2 = (w2 * pct) / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};

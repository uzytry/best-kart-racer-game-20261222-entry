// Circuit builder: lays out road segments (curve + hill), roadside scenery,
// item-box rows, boost pads, coin arcs and the dirt shortcut, and derives
// the minimap outline from the same curve data the renderer drives on.
import { SEG_LEN, RUMBLE } from './config.js';

const easeIn = (a, b, t) => a + (b - a) * t * t;
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const lastY = (segs) => (segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y);

function addSegment(segs, curve, y) {
  const n = segs.length;
  segs.push({
    index: n,
    curve,
    sprites: [],      // roadside scenery {kind, offset, scale}
    boxes: [],        // item boxes at lateral offsets
    coins: [],        // coin pickups at lateral offsets
    boostPad: false,  // chevron pad on the tarmac
    shortcut: false,  // dirt inside the hairpin: no off-road slow-down
    oil: [],          // dropped oil slicks {offset, owner}
    p1: { world: { x: 0, y: lastY(segs), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    fog: 0, clip: 0, looped: false,
    color: Math.floor(n / RUMBLE) % 2,
  });
}

function addRoad(segs, enter, hold, leave, curve, y) {
  const startY = lastY(segs);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segs, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segs, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segs, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

const addStraight = (segs, n, y = 0) => addRoad(segs, n, n, n, 0, y);
const addCurve = (segs, n, curve, y = 0) => addRoad(segs, n, n, n, curve, y);
const addHill = (segs, n, y) => addRoad(segs, n, n, n, 0, y);
const addSCurves = (segs) => {
  addRoad(segs, 18, 18, 18, -3, 6);
  addRoad(segs, 18, 18, 18, 4, -4);
  addRoad(segs, 18, 18, 18, 2, 8);
  addRoad(segs, 18, 18, 18, -2, -6);
  addRoad(segs, 18, 18, 18, -4, 2);
};

function addSprite(segs, n, kind, offset, scale = 1) {
  const seg = segs[((n % segs.length) + segs.length) % segs.length];
  seg.sprites.push({ kind, offset, scale });
}

export function buildTrack(trackDef) {
  const segs = [];
  let hairpinStart;
  if (trackDef.id === 'canyon') {
    // Sunset Canyon: tighter, hillier, two switchbacks before the hairpin.
    addStraight(segs, 22);
    addCurve(segs, 28, -3.4, 8);
    addCurve(segs, 24, 4.8, 6);
    addHill(segs, 20, 16);
    addCurve(segs, 32, -5.2, -12);
    addStraight(segs, 10, -2);
    addSCurves(segs);
    addCurve(segs, 26, 5.6, 4);
    hairpinStart = segs.length;
    addCurve(segs, 40, 6.4, 0);       // right-hand hairpin, dirt inside
    addStraight(segs, 14, -4);
    addCurve(segs, 30, -4.4, 2);
    addStraight(segs, 16);
  } else {
    // Sunny Bay: start straight past the grandstand, sweepers, S-curves, a
    // hill climb, the hairpin with its dirt shortcut, then home.
    addStraight(segs, 26);            // start / finish straight
    addCurve(segs, 30, 2.2, 4);       // gentle right, rising
    addStraight(segs, 14, 2);
    addCurve(segs, 34, -4.2, -6);     // fast left downhill
    addSCurves(segs);                 // the wiggle
    addHill(segs, 26, 14);            // climb
    addCurve(segs, 26, 3.4, -10);     // crest right, falling
    addStraight(segs, 12);
    hairpinStart = segs.length;
    addCurve(segs, 40, -6.4, 0);      // the hairpin (shortcut inside)
    addStraight(segs, 16, 3);
    addCurve(segs, 30, 4.6, -3);      // final sweeper onto the straight
    addStraight(segs, 18);
  }

  // Flatten the seam so the lap loops seamlessly.
  const totalY = lastY(segs);
  for (let n = 0; n < segs.length; n++) {
    const fix = (totalY * n) / segs.length;
    segs[n].p1.world.y -= fix;
    segs[n].p2.world.y -= ((totalY * (n + 1)) / segs.length);
  }

  const bay = trackDef.scenery === 'bay';
  // Roadside scenery, denser near the start so the grid shot reads as a venue.
  for (let n = 0; n < segs.length; n += 2) {
    const side = n % 4 === 0 ? -1 : 1;
    if (bay) {
      addSprite(segs, n, n % 10 === 0 ? 'palm' : 'tree', side * (2.6 + (n % 5) * 0.55), 1 + (n % 3) * 0.18);
      if (n % 14 === 0) addSprite(segs, n, 'balloon', -side * 5.2, 1.15);
      if (n % 22 === 0) addSprite(segs, n, 'house', side * 4.6, 1.05);
    } else {
      addSprite(segs, n, n % 8 === 0 ? 'cactus' : 'rock', side * (2.5 + (n % 5) * 0.6), 1 + (n % 3) * 0.22);
      if (n % 18 === 0) addSprite(segs, n, 'mesa', -side * 6.0, 1.5);
      if (n % 26 === 0) addSprite(segs, n, 'balloon', side * 5.4, 1.1);
    }
  }
  // Grandstand + start gantry + flags along the home straight.
  for (let n = 14; n < 38; n += 8) addSprite(segs, n, 'grandstand', -5.6, 0.95);
  for (let n = 4; n < 30; n += 8) addSprite(segs, n, 'flags', 2.7, 1);
  addSprite(segs, 0, 'gantry', 0, 1);
  addSprite(segs, hairpinStart - 4, 'sign-shortcut', 2.4, 1);
  addSprite(segs, hairpinStart + 62, 'sign-boost', -3.1, 1);

  // Shortcut: dirt on the inside (left) of the hairpin, boost pad at exit.
  for (let n = hairpinStart + 8; n < hairpinStart + 96; n++) segs[n % segs.length].shortcut = true;
  segs[(hairpinStart + 100) % segs.length].boostPad = true;

  // Item-box rows: four abreast, five rows a lap, always worth a detour.
  const boxRows = [44, 128, 214, 318, 402];
  for (const at of boxRows) {
    const seg = segs[at % segs.length];
    seg.boxes = [-0.66, -0.22, 0.22, 0.66].map((offset) => ({ offset, taken: 0, spin: at }));
  }
  // Boost pads on the racing line out of two corners.
  for (const at of [96, 262, 452]) segs[at % segs.length].boostPad = true;
  // Coin arcs: a breadcrumb line through the S-curves and over the hill.
  for (let n = 0; n < 10; n++) segs[(150 + n * 3) % segs.length].coins.push({ offset: Math.sin(n * 0.9) * 0.6, taken: false });
  for (let n = 0; n < 8; n++) segs[(268 + n * 3) % segs.length].coins.push({ offset: -0.4 + n * 0.11, taken: false });

  // Minimap outline: a clean schematic of the circuit (start straight at the
  // bottom, S-curves top-left, hairpin top-right), sampled once per segment
  // through a closed Catmull-Rom spline so kart dots ride the line.
  const ctrl = [
    [0.30, 0.92], [0.62, 0.92], [0.86, 0.80], [0.90, 0.58], [0.74, 0.46],
    [0.82, 0.28], [0.66, 0.12], [0.44, 0.16], [0.34, 0.30], [0.46, 0.42],
    [0.30, 0.52], [0.14, 0.44], [0.10, 0.64], [0.18, 0.84],
  ];
  const map = [];
  for (let n = 0; n < segs.length; n++) {
    const t = (n / segs.length) * ctrl.length;
    const i = Math.floor(t), f = t - i;
    const p = (k) => ctrl[((i + k) % ctrl.length + ctrl.length) % ctrl.length];
    const [p0, p1, p2, p3] = [p(-1), p(0), p(1), p(2)];
    const spline = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f);
    map.push({ x: spline(p0[0], p1[0], p2[0], p3[0]) * 100, z: spline(p0[1], p1[1], p2[1], p3[1]) * 100 });
  }
  const xs = map.map((p) => p.x), zs = map.map((p) => p.z);
  const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };

  return {
    segments: segs,
    length: segs.length * SEG_LEN,
    count: segs.length,
    hairpinStart,
    shortcutSide: trackDef.id === 'canyon' ? 1 : -1,
    map, bounds,
  };
}

export const segmentAt = (track, z) =>
  track.segments[((Math.floor(z / SEG_LEN) % track.count) + track.count) % track.count];

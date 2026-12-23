// Turbo Tumble Kart GP — game shell: menu with a live demo race behind it,
// countdown on the grid, the race itself, finish and podium. Also hosts the
// deterministic ?shot= scenes used for the entry screenshots (real renders
// of this same code, frozen mid-action so the pack stays in frame).
import { VIEW_W, VIEW_H, TRACKS, SEG_LEN, MAX_SPEED, clamp } from './config.js';
import { buildTrack, segmentAt } from './track.js';
import { makeRace, updateRace, useItem, ranking } from './race.js';
import { renderScene } from './render.js';
import { drawHUD, drawMenu, drawCountdown, drawPodium } from './hud.js';
import { makeInput } from './input.js';
import { KartAudio } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const audio = new KartAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = Number(params.get('seed') || 7);
const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

let trackIdx = 0;
let track = buildTrack(TRACKS[0]);
let race = makeRace(track, rng);
let mode = 'menu';            // menu | countdown+racing (race.state) | podium
let view = { time: 0, skyOff: 0, hillOff: 0 };
let hover = null;
let lastBeep = 9;
let podiumT = 0;

function newRace(idx) {
  trackIdx = idx;
  track = buildTrack(TRACKS[idx]);
  race = makeRace(track, rng);
  view.skyOff = 0; view.hillOff = 0;
  lastBeep = 9; podiumT = 0;
}

function startRace() {
  audio.ensure();
  newRace(trackIdx);
  mode = 'race';
}

// Menu demo: the whole pack circulating behind the title, autopilot driving.
function demoRace() {
  newRace(trackIdx);
  race.state = 'racing';
  race.karts.forEach((kart, i) => {
    kart.z = 9000 + i * SEG_LEN * 3.2;
    kart.offset = [-0.4, 0.35, -0.15, 0.55, -0.6, 0.1, -0.3, 0.45][i];
    kart.speed = MAX_SPEED * 0.82;
    kart.lap = 2;
  });
  race.player.item = 'chili';
  race.time = 38.4;
}

const input = makeInput(canvas, {
  isRacing: () => mode === 'race' && race.state === 'racing',
  onItem: () => { if (mode === 'race') { audio.ensure(); useItem(race, race.player, audio); } },
  onConfirm: () => { if (mode === 'menu' || mode === 'podium') startRace(); },
  onTrack: (i) => { if (mode === 'menu') { trackIdx = i; demoRace(); } },
  onMenu: () => { mode = 'menu'; demoRace(); },
  onRestart: () => { if (mode !== 'menu') startRace(); },
  onHover: (p) => {
    hover = (p.x > VIEW_W / 2 - 190 && p.x < VIEW_W / 2 + 190 && p.y > 462 && p.y < 538) ? 'start' : null;
    canvas.style.cursor = hover || mode === 'menu' ? 'pointer' : 'default';
  },
  onClick: (p) => {
    audio.ensure();
    if (mode === 'menu') {
      if (p.y > 278 && p.y < 426) {
        const i = p.x < VIEW_W / 2 ? 0 : 1;
        if (i !== trackIdx) { trackIdx = i; demoRace(); return; }
      }
      startRace();
    } else if (mode === 'podium') startRace();
    else useItem(race, race.player, audio);
  },
});

function autopilot() {
  const seg = segmentAt(track, race.player.z + SEG_LEN * 10);
  const target = clamp(-seg.curve * 0.12, -0.7, 0.7);
  return {
    up: true, down: false, drift: Math.abs(seg.curve) > 4.5,
    left: race.player.offset > target + 0.08,
    right: race.player.offset < target - 0.08,
  };
}

// ---- deterministic screenshot scenes --------------------------------------
function place(kart, seg, offset, lap, speedPct = 0.9) {
  kart.z = seg * SEG_LEN;
  kart.offset = offset;
  kart.lap = lap;
  kart.speed = MAX_SPEED * speedPct;
}

function setupShot(name) {
  if (name === 'grid') {
    newRace(0);
    mode = 'race';
    race.state = 'countdown';
    race.countT = 2.55;               // two red lights lit
    race.karts.forEach((k) => { k.speed = 0; });
    race.player.offset = 0.12;        // centre the grid in frame
  } else if (name === 'drift') {
    newRace(1);                        // Sunset Canyon hairpin + shortcut
    mode = 'race';
    race.state = 'racing';
    const hp = track.hairpinStart + 34;
    place(race.player, hp, 0.55, 3, 0.94);
    race.player.drift = 1.45; race.player.driftDir = 1;
    race.player.boostT = 1.2; race.player.item = 'star'; race.player.coins = 8;
    race.player.steerVis = 1;
    const spots = [[13, 0.3], [19, -0.45], [25, 0.55], [32, -0.1], [9, 0.78], [38, 0.2], [44, -0.6]];
    race.karts.slice(1).forEach((k, i) => place(k, hp + spots[i][0], spots[i][1], i < 3 ? 3 : 2));
    race.time = 71.8;
    race.banner = '🔔 FINAL LAP!'; race.bannerT = 9;
    race.message = '🔥 SUPER DRIFT CHARGED — release SHIFT!'; race.messageT = 9;
    race.bees.push({ from: race.karts[3], target: race.player, t: 0.4, z: race.player.z + SEG_LEN * 3, offset: 0.4 });
    for (let i = 0; i < 26; i++) race.particles.push({
      x: race.player.offset + (rng() - 0.5) * 0.9, z: race.player.z - rng() * SEG_LEN * 2,
      life: 0.5, color: '#ffffff', vx: 0, size: 0.6 + rng(),
    });
  } else if (name === 'finish') {
    newRace(0);
    mode = 'podium';
    race.state = 'finished';
    race.time = 96.4;
    race.karts.forEach((k, i) => {
      k.lap = 4; k.finished = 96.4 + i * 1.7;
      k.z = track.length - (i + 1) * SEG_LEN * 4;
    });
    race.player.finished = 96.4;
    race.player.coins = 9;
  } else {                             // 'race' — the cover: mid-pack action
    newRace(0);
    mode = 'race';
    race.state = 'racing';
    place(race.player, 116, 0.18, 2, 0.97);
    race.player.boostT = 1.4; race.player.item = 'bee'; race.player.coins = 6;
    race.player.shield = true;
    const spots = [[12, -0.42, 2], [18, 0.45, 2], [9, 0.78, 1], [23, -0.2, 1], [28, 0.3, 1], [34, -0.55, 1], [40, 0.05, 1]];
    race.karts.slice(1).forEach((k, i) => place(k, 116 + spots[i][0], spots[i][1], spots[i][2]));
    race.karts[2].boostT = 1;
    race.time = 47.3;
    race.banner = 'LAP 2/3'; race.bannerT = 9;
    race.message = '🐝 Homing Bee ready — SPACE to sting Zola!'; race.messageT = 9;
  }
}

if (shot) setupShot(shot);
else demoRace();

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  view.time += dt;
  const def = TRACKS[trackIdx];

  if (!shot) {
    if (mode === 'menu') {
      updateRace(race, autopilot(), dt, null);
      race.bannerT = 0; race.messageT = 0;
    } else if (mode === 'race') {
      const before = race.state;
      updateRace(race, input, dt, audio);
      if (race.state === 'countdown') {
        const n = Math.ceil(race.countT - 0.6);
        if (n !== lastBeep && n > 0) { lastBeep = n; audio.beep(); }
      }
      if (before !== 'finished' && race.state === 'finished') podiumT = 0;
      if (race.state === 'finished') {
        podiumT += dt;
        if (podiumT > 3.2) mode = 'podium';
      }
    }
    const seg = segmentAt(track, race.player.z);
    const speedPct = race.player.speed / MAX_SPEED;
    view.skyOff += seg.curve * speedPct * dt * 26;
    view.hillOff += seg.curve * speedPct * dt * 90;
    audio.engine(Math.abs(speedPct), mode === 'race');
  }

  view.hidePlayer = mode === 'podium';
  renderScene(ctx, race, def, view);
  if (mode === 'menu') drawMenu(ctx, def, trackIdx, TRACKS, view.time, hover);
  else if (mode === 'podium') drawPodium(ctx, race, view.time);
  else {
    drawHUD(ctx, race, def, view.time);
    if (race.state === 'countdown') drawCountdown(ctx, race);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for headless smoke tests: proves the sim runs and ranks karts.
window.__kartGP = { get race() { return race; }, ranking, startRace };

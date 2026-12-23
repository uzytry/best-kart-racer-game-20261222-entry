// Race simulation: the player's kart, seven AI rivals with rubber-banding
// and racing lines, item effects (boost / shield / bee / oil / star), drift
// charging, coins, lap counting and the live ranking.
import { RACERS, MAX_SPEED, SEG_LEN, TOTAL_LAPS, clamp, drawItem, overlap } from './config.js';
import { segmentAt } from './track.js';

export function makeKart(def, gridSlot) {
  return {
    def, name: def.name, isPlayer: gridSlot === 7,
    // Grid: two columns behind the line, player starts last and hunts.
    z: -Math.floor(gridSlot / 2) * SEG_LEN * 4.1 - (gridSlot === 7 ? SEG_LEN * 0.7 : 0),
    offset: gridSlot % 2 === 0 ? -0.5 : 0.5,
    speed: 0, lap: 1, finished: 0, total: 0,
    item: null, boostT: 0, starT: 0, shield: false, spinT: 0,
    drift: 0, driftDir: 0, coins: 0, wobble: Math.random() * 9,
    aiThink: 0, aiTarget: def.line, beeT: 0,
  };
}

export function makeRace(track, rng) {
  const karts = RACERS.map((def, i) => makeKart(def, i === 0 ? 7 : i - 1));
  return {
    track, rng, karts,
    player: karts[0],
    time: 0, state: 'countdown', countT: 3.6,
    banner: '', bannerT: 0, bees: [], particles: [],
    message: '', messageT: 0,
  };
}

export const kartTotal = (race, kart) =>
  (kart.lap - 1) * race.track.length + kart.z;

export function ranking(race) {
  return [...race.karts].sort((a, b) => kartTotal(race, b) - kartTotal(race, a));
}
export const playerPosition = (race) => ranking(race).indexOf(race.player) + 1;

function say(race, text, secs = 2.2) { race.message = text; race.messageT = secs; }
function banner(race, text) { race.banner = text; race.bannerT = 2.4; }

export function giveItem(race, kart) {
  const pos = ranking(race).indexOf(kart) + 1;
  kart.item = drawItem(pos, race.rng);
  if (kart.isPlayer) say(race, `Item: ${kart.item === 'chili' ? '🌶 Chili Boost' : kart.item === 'bee' ? '🐝 Homing Bee' : kart.item === 'star' ? '⭐ Golden Star' : kart.item === 'bubble' ? '🫧 Bubble Shield' : '🛢 Oil Slick'} — press SPACE!`);
}

export function useItem(race, kart, audio) {
  if (!kart.item || kart.spinT > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'chili') { kart.boostT = Math.max(kart.boostT, 1.6); audio?.boost(); }
  if (item === 'star') { kart.starT = 4.5; kart.boostT = Math.max(kart.boostT, 4.5); audio?.star(); }
  if (item === 'bubble') { kart.shield = true; audio?.shield(); }
  if (item === 'oil') {
    const seg = segmentAt(race.track, kart.z - SEG_LEN * 2);
    seg.oil.push({ offset: kart.offset, owner: kart.name, age: 0 });
    if (kart.isPlayer) say(race, '🛢 Oil dropped behind you!');
  }
  if (item === 'bee') {
    const ahead = ranking(race).filter((k) => kartTotal(race, k) > kartTotal(race, kart) + 100);
    const target = ahead[ahead.length - 1];
    if (target) {
      race.bees.push({ from: kart, target, t: 0, z: kart.z, offset: kart.offset });
      if (kart.isPlayer) say(race, `🐝 Bee away — hunting ${target.name}!`);
      audio?.bee();
    } else if (kart.isPlayer) say(race, '🐝 No kart ahead — bee saved for later!');
    if (!target) kart.item = 'bee';
  }
}

function hitKart(race, kart, cause, audio) {
  if (kart.starT > 0) return;
  if (kart.shield) {
    kart.shield = false;
    if (kart.isPlayer) { say(race, '🫧 Bubble popped — hit blocked!'); audio?.pop(); }
    return;
  }
  kart.spinT = 1.15;               // exactly one spin, then you are rolling
  kart.speed *= 0.25;
  if (kart.isPlayer) { say(race, cause === 'bee' ? '🐝 Stung! You spin out!' : '🛢 Oil! You spin out!'); audio?.spin(); }
  else if (cause === 'bee') say(race, `🐝 ${kart.name} got stung!`);
}

function pickupChecks(race, kart, audio) {
  const seg = segmentAt(race.track, kart.z);
  for (const box of seg.boxes) {
    if (box.taken > 0) continue;
    if (overlap(kart.offset, 0.55, box.offset, 0.5, 0.9)) {
      box.taken = 6;
      if (!kart.item) { giveItem(race, kart); if (kart.isPlayer) audio?.pickup(); }
    }
  }
  for (const coin of seg.coins) {
    if (!coin.taken && overlap(kart.offset, 0.55, coin.offset, 0.4, 0.9)) {
      coin.taken = true;
      kart.coins++;
      if (kart.isPlayer) { say(race, `🪙 Coin! ${kart.coins} collected — top speed up`, 1.2); audio?.coin(); }
    }
  }
  if (seg.boostPad && Math.abs(kart.offset) < 0.85 && kart.boostT < 0.4) {
    kart.boostT = 0.9;
    if (kart.isPlayer) audio?.boost();
  }
  for (let i = seg.oil.length - 1; i >= 0; i--) {
    const slick = seg.oil[i];
    if (slick.owner !== kart.name && slick.age > 0.6 && overlap(kart.offset, 0.55, slick.offset, 0.55, 0.85)) {
      seg.oil.splice(i, 1);
      hitKart(race, kart, 'oil', audio);
    }
  }
}

function updateAI(race, kart, dt, audio) {
  const seg = segmentAt(race.track, kart.z);
  const ahead = segmentAt(race.track, kart.z + SEG_LEN * 14);
  kart.aiThink -= dt;
  if (kart.aiThink <= 0) {
    kart.aiThink = 0.5 + race.rng() * 0.7;
    // Racing line: hug the inside of the coming curve, with personality.
    kart.aiTarget = clamp(-ahead.curve * 0.13 + kart.def.line * 0.5, -0.78, 0.78);
    // Swerve for an item box when empty-handed, dodge oil when it is close.
    if (!kart.item && race.rng() < 0.65) {
      for (let n = 4; n < 26; n += 2) {
        const s = segmentAt(race.track, kart.z + SEG_LEN * n);
        const free = s.boxes.find((b) => b.taken <= 0);
        if (free) { kart.aiTarget = free.offset; break; }
      }
    }
    if (kart.item && race.rng() < 0.55) useItem(race, kart, null);
  }
  // Avoid the kart directly ahead instead of ghosting through it.
  for (const other of race.karts) {
    if (other === kart) continue;
    const dz = kartTotal(race, other) - kartTotal(race, kart);
    if (dz > 0 && dz < SEG_LEN * 2.4 && Math.abs(other.offset - kart.offset) < 0.5) {
      kart.aiTarget = clamp(kart.offset + (kart.offset <= other.offset ? -0.62 : 0.62), -0.85, 0.85);
    }
  }
  const steer = clamp((kart.aiTarget - kart.offset) * 2.4, -1, 1);
  kart.offset = clamp(kart.offset + steer * dt * (0.55 + kart.speed / MAX_SPEED), -1.25, 1.25);

  // Pace: skill, corner braking, and gentle rubber-banding toward the player
  // so the pack stays a race instead of a parade.
  const gap = (kartTotal(race, kart) - kartTotal(race, race.player)) / SEG_LEN;
  const rubber = clamp(1 - gap * 0.0016, 0.93, 1.07);
  const corner = 1 - Math.min(0.34, Math.abs(seg.curve) * 0.045);
  let target = MAX_SPEED * kart.def.skill * rubber * corner;
  if (kart.boostT > 0) target = MAX_SPEED * 1.42;
  if (kart.spinT > 0) target = MAX_SPEED * 0.12;
  if (Math.abs(kart.offset) > 1 && !seg.shortcut) target = Math.min(target, MAX_SPEED * 0.42);
  kart.speed += clamp(target - kart.speed, -MAX_SPEED * dt * 1.5, MAX_SPEED * dt * 0.42);
  advance(race, kart, dt, audio);
}

function advance(race, kart, dt, audio) {
  kart.z += kart.speed * dt;
  kart.boostT = Math.max(0, kart.boostT - dt);
  kart.starT = Math.max(0, kart.starT - dt);
  kart.spinT = Math.max(0, kart.spinT - dt);
  if (kart.z >= race.track.length) {
    kart.z -= race.track.length;
    kart.lap++;
    if (kart.lap > TOTAL_LAPS && !kart.finished) {
      kart.finished = race.time;
      if (kart.isPlayer) {
        race.state = 'finished';
        banner(race, playerPosition(race) === 1 ? '🏆 YOU WIN!' : '🏁 FINISH!');
        audio?.fanfare();
      }
    } else if (kart.isPlayer && kart.lap === TOTAL_LAPS) {
      banner(race, '🔔 FINAL LAP!');
      audio?.bell();
    } else if (kart.isPlayer && kart.lap <= TOTAL_LAPS) {
      banner(race, `LAP ${kart.lap} / ${TOTAL_LAPS}`);
    }
  }
  pickupChecks(race, kart, audio);
}

export function updatePlayer(race, input, dt, audio) {
  const p = race.player;
  const seg = segmentAt(race.track, p.z);
  const speedPct = p.speed / MAX_SPEED;
  const dx = dt * 2.05 * (0.35 + speedPct * 0.85);
  const steering = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  // Drift: hold SHIFT into a turn to charge, release for a mini-turbo.
  const drifting = input.drift && steering !== 0 && speedPct > 0.45 && p.spinT <= 0;
  if (drifting) {
    if (p.driftDir === 0) p.driftDir = steering;
    p.drift = Math.min(1.6, p.drift + dt);
    p.offset += p.driftDir * dx * 0.82;
    spawnSmoke(race, p);
  } else {
    if (p.drift > 0.55) {           // charged release = boost
      p.boostT = Math.max(p.boostT, 0.55 + p.drift * 0.55);
      say(race, p.drift > 1.25 ? '🔥 SUPER DRIFT BOOST!' : '💨 Drift boost!', 1.1);
      audio?.boost();
    }
    p.drift = 0; p.driftDir = 0;
    p.offset += steering * dx;
  }
  // Centrifugal push throws you wide in fast curves — the racing line matters.
  p.offset -= dx * speedPct * seg.curve * 0.31;
  p.offset = clamp(p.offset, -2.4, 2.4);
  p.steerVis = steering;

  const offRoad = Math.abs(p.offset) > 1 && !(seg.shortcut && p.offset * race.track.shortcutSide > 0.7);
  const coinBonus = 1 + Math.min(10, p.coins) * 0.006;
  let target = 0;
  if (input.up) target = MAX_SPEED * coinBonus;
  if (p.boostT > 0) target = MAX_SPEED * 1.45;
  if (input.down) target = -MAX_SPEED * 0.18;
  if (offRoad && p.boostT <= 0) target = Math.min(target, MAX_SPEED * 0.4);
  if (p.spinT > 0) target = MAX_SPEED * 0.1;
  const accel = target > p.speed ? MAX_SPEED * dt * 0.5 : MAX_SPEED * dt * 1.7;
  p.speed += clamp(target - p.speed, -accel, accel);
  if (offRoad && speedPct > 0.3) spawnSmoke(race, p, '#c9a35f');
  advance(race, p, dt, audio);
}

function spawnSmoke(race, kart, color = '#ffffff') {
  race.particles.push({
    x: kart.offset, z: kart.z, life: 0.55, color,
    vx: (race.rng() - 0.5) * 0.7, size: 0.5 + race.rng() * 0.7,
  });
  if (race.particles.length > 140) race.particles.splice(0, 40);
}

export function updateRace(race, input, dt, audio) {
  race.bannerT = Math.max(0, race.bannerT - dt);
  race.messageT = Math.max(0, race.messageT - dt);
  for (const seg of race.track.segments) {
    for (const box of seg.boxes) if (box.taken > 0) box.taken -= dt;
    for (const slick of seg.oil) slick.age += dt;
  }
  race.particles = race.particles.filter((pt) => (pt.life -= dt) > 0);

  if (race.state === 'countdown') {
    race.countT -= dt;
    if (race.countT <= 0) { race.state = 'racing'; banner(race, '🟢 GO! GO! GO!'); audio?.go(); }
    return;
  }
  if (race.state !== 'racing' && race.state !== 'finished') return;
  race.time += dt;

  // Bees home in over ~1.4s, then sting exactly once.
  for (let i = race.bees.length - 1; i >= 0; i--) {
    const bee = race.bees[i];
    bee.t += dt / 1.4;
    bee.z += (bee.target.z + (bee.target.lap - bee.from.lap) * race.track.length - bee.z) * dt * 2.6;
    bee.offset += (bee.target.offset - bee.offset) * dt * 3.2;
    if (bee.t >= 1) { hitKart(race, bee.target, 'bee', audio); race.bees.splice(i, 1); }
  }

  for (const kart of race.karts) {
    if (kart.isPlayer) {
      if (race.state === 'racing') updatePlayer(race, input, dt, audio);
      else { kart.speed *= 0.995; advance(race, kart, dt, null); }
    } else updateAI(race, kart, dt, audio);
  }
  // Kart-to-kart bumps: a nudge, not a wall — stars shove rivals aside.
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i], b = race.karts[j];
      const dz = Math.abs(kartTotal(race, a) - kartTotal(race, b));
      if (dz < SEG_LEN * 0.9 && Math.abs(a.offset - b.offset) < 0.52) {
        const push = (a.offset <= b.offset ? -1 : 1) * dt * 1.4;
        a.offset = clamp(a.offset + push, -1.6, 1.6);
        b.offset = clamp(b.offset - push, -1.6, 1.6);
        if (a.starT > 0) hitKart(race, b, 'star', audio);
        if (b.starT > 0) hitKart(race, a, 'star', audio);
      }
    }
  }
}

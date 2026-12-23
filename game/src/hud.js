// Heads-up display, title menu, countdown lights and the finish podium:
// position, lap counter, speed, item slot, standings tower and minimap —
// everything a screenshot needs to read as a complete kart racer at a glance.
import { VIEW_W as W, VIEW_H as H, TOTAL_LAPS, ITEMS, ordinal, clamp } from './config.js';
import { ranking, playerPosition, kartTotal } from './race.js';
import { drawKart } from './render.js';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = 'rgba(14,18,32,0.72)';
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}

const fmtTime = (t) => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

export function drawHUD(ctx, race, def, time) {
  const p = race.player;
  const pos = playerPosition(race);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

  // Position + lap, top-left, big enough to read in a thumbnail.
  panel(ctx, 22, 20, 252, 118);
  ctx.fillStyle = pos === 1 ? '#ffd23e' : '#ffffff';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText(ordinal(pos), 42, 88);
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('/ 8', 42 + ctx.measureText(ordinal(pos)).width + 8, 88);
  ctx.fillStyle = '#7be0ff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 42, 126);

  // Item slot, top-centre: icon, name, and the key that fires it.
  panel(ctx, W / 2 - 128, 20, 256, 92);
  if (p.item) {
    const item = ITEMS[p.item];
    const pulse = 1 + Math.sin(time * 6) * 0.05;
    ctx.font = `${44 * pulse}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(item.icon, W / 2 - 74, 82);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 23px system-ui, sans-serif';
    ctx.fillText(item.label, W / 2 - 38, 62);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('SPACE / CLICK', W / 2 - 38, 90);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('？ drive through a ? box', W / 2, 62);
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('for an item', W / 2, 88);
    ctx.textAlign = 'left';
  }
  if (p.shield) {
    panel(ctx, W / 2 - 92, 118, 184, 34, 17);
    ctx.fillStyle = '#8cdcff'; ctx.font = '900 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🫧 SHIELD UP', W / 2, 142);
    ctx.textAlign = 'left';
  }

  // Standings tower, top-right.
  const order = ranking(race);
  panel(ctx, W - 238, 20, 216, 8 * 27 + 44);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText(`🏁 ${def.name}`, W - 218, 50);
  order.forEach((kart, i) => {
    const y = 78 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,62,0.28)';
      ctx.fillRect(W - 230, y - 19, 200, 25);
    }
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(W - 208, y - 6, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = kart.isPlayer ? '900 19px system-ui, sans-serif' : '700 18px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${kart.name}${kart.isPlayer ? ' (you)' : ''}`, W - 192, y);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`L${Math.min(kart.lap, TOTAL_LAPS)}`, W - 36, y);
    ctx.textAlign = 'left';
  });

  // Speed + drift meter, bottom-right.
  const kmh = Math.round(Math.abs(p.speed) / 12400 * 168);
  panel(ctx, W - 252, H - 128, 230, 106);
  ctx.fillStyle = p.boostT > 0 ? '#ffb02e' : '#ffffff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), W - 108, H - 62);
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('km/h', W - 42, H - 62);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(W - 232, H - 48, 190, 12);
  ctx.fillStyle = p.drift > 1.25 ? '#ff5d3e' : p.drift > 0.55 ? '#ffb02e' : '#7be0ff';
  ctx.fillRect(W - 232, H - 48, 190 * clamp(p.drift / 1.6, 0, 1), 12);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(p.drift > 0.55 ? 'DRIFT CHARGED — RELEASE!' : 'DRIFT: SHIFT + A/D', W - 232, H - 30);

  // Coins + race clock, bottom-left.
  panel(ctx, 22, H - 104, 212, 82);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.fillText(`🪙 × ${p.coins}`, 42, H - 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText(`⏱ ${fmtTime(race.time)}`, 42, H - 32);

  drawMinimap(ctx, race);

  // Centre banner + toast message.
  if (race.bannerT > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(race.bannerT, 0, 1);
    ctx.font = '900 74px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 12; ctx.strokeStyle = 'rgba(14,18,32,0.85)';
    ctx.strokeText(race.banner, W / 2, H * 0.34);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(race.banner, W / 2, H * 0.34);
    ctx.restore();
  }
  if (race.messageT > 0) {
    ctx.font = '800 25px system-ui, sans-serif';
    const tw = ctx.measureText(race.message).width + 44;
    panel(ctx, W / 2 - tw / 2, H - 268, tw, 46, 23);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(race.message, W / 2, H - 237);
    ctx.textAlign = 'left';
  }
}

function drawMinimap(ctx, race) {
  const { map, bounds, count } = race.track;
  const boxW = 196, boxH = 196, bx = 22, by = H - 104 - boxH - 14;
  panel(ctx, bx, by, boxW, boxH);
  const sx = (boxW - 36) / Math.max(1, bounds.maxX - bounds.minX);
  const sz = (boxH - 36) / Math.max(1, bounds.maxZ - bounds.minZ);
  const px = (pt) => bx + 18 + (pt.x - bounds.minX) * sx;
  const pz = (pt) => by + 18 + (pt.z - bounds.minZ) * sz;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  map.forEach((pt, i) => (i === 0 ? ctx.moveTo(px(pt), pz(pt)) : ctx.lineTo(px(pt), pz(pt))));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#3a4358'; ctx.lineWidth = 3.5;
  ctx.stroke();
  // Start tick.
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(px(map[0]) - 5, pz(map[0]) - 5, 10, 10);
  for (const kart of race.karts) {
    const idx = ((Math.floor(kart.z / 200) % count) + count) % count;
    const pt = map[idx];
    ctx.fillStyle = kart.def.color;
    ctx.beginPath(); ctx.arc(px(pt), pz(pt), kart.isPlayer ? 8 : 6, 0, 7); ctx.fill();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(px(pt), pz(pt), 10, 0, 7); ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('TRACK MAP', bx + 14, by + 22);
}

export function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countT - 0.6);
  panel(ctx, W / 2 - 170, 128, 340, 150, 24);
  for (let i = 0; i < 3; i++) {
    const lit = race.countT < 3.6 - i * 1.0;
    ctx.fillStyle = lit ? '#e63b2e' : 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(W / 2 - 84 + i * 84, 182, 32, 0, 7); ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255,120,100,0.5)';
      ctx.beginPath(); ctx.arc(W / 2 - 84 + i * 84, 182, 44, 0, 7); ctx.fill();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(n > 0 ? `READY… ${n}` : 'GO!', W / 2, 262);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('Hold W / UP — you start 8th. Hunt them down!', W / 2, 306);
  ctx.textAlign = 'left';
}

export function drawMenu(ctx, def, trackIdx, tracks, time, hover) {
  ctx.fillStyle = 'rgba(10,14,28,0.42)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  // Title with a chunky drop shadow.
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(14,18,32,0.9)';
  ctx.fillText('TURBO TUMBLE', W / 2 + 5, 138 + 5);
  const grad = ctx.createLinearGradient(0, 60, 0, 150);
  grad.addColorStop(0, '#ffe95e'); grad.addColorStop(0.55, '#ffb02e'); grad.addColorStop(1, '#e63b2e');
  ctx.fillStyle = grad;
  ctx.fillText('TURBO TUMBLE', W / 2, 138);
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('🏎  K A R T   G P  🏁', W / 2, 202);
  ctx.font = '700 23px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText('8 karts · 3 laps · items, drifts & one very rude bee', W / 2, 242);

  // Track cards.
  tracks.forEach((t, i) => {
    const x = W / 2 - 430 + i * 440, y = 278, w = 420, h = 148;
    const active = i === trackIdx;
    panel(ctx, x, y, w, h, 20);
    if (active) {
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 5;
      ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
    }
    ctx.fillStyle = active ? '#ffd23e' : '#ffffff';
    ctx.font = '900 36px system-ui, sans-serif';
    ctx.fillText(`${i === 0 ? '🌴' : '🌵'} ${t.name}`, x + w / 2, y + 56);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '600 19px system-ui, sans-serif';
    wrapText(ctx, t.tag, x + w / 2, y + 92, w - 44, 25);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(active ? '● SELECTED — press 1 / 2 or click' : 'press 1 / 2 or click', x + w / 2, y + h - 16);
  });

  // Start button.
  const bw = 380, bh = 76, bx = W / 2 - bw / 2, by = 462;
  const pulse = 1 + Math.sin(time * 4) * 0.02;
  ctx.save();
  ctx.translate(W / 2, by + bh / 2); ctx.scale(pulse, pulse); ctx.translate(-W / 2, -(by + bh / 2));
  ctx.fillStyle = hover === 'start' ? '#ff5a3e' : '#e63b2e';
  ctx.beginPath();
  ctx.moveTo(bx + 20, by);
  ctx.arcTo(bx + bw, by, bx + bw, by + bh, 20);
  ctx.arcTo(bx + bw, by + bh, bx, by + bh, 20);
  ctx.arcTo(bx, by + bh, bx, by, 20);
  ctx.arcTo(bx, by, bx + bw, by, 20);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText('▶  START RACE', W / 2, by + 52);
  ctx.restore();

  panel(ctx, W / 2 - 470, 562, 940, 128, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('W drive · S brake · A/D or arrow keys steer · SHIFT drift (release = boost)', W / 2, 602);
  ctx.fillText('SPACE / click = use item · ? boxes give chili, bee, bubble, oil or a star', W / 2, 636);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('Tip: cut the dirt shortcut inside the hairpin — and mind the bee. 🐝', W / 2, 668);
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillText(line.trim(), cx, yy);
      line = ''; yy += lh;
    }
    line += word + ' ';
  }
  ctx.fillText(line.trim(), cx, yy);
}

export function drawPodium(ctx, race, time) {
  ctx.fillStyle = 'rgba(10,14,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  const order = ranking(race);
  const pos = playerPosition(race);
  ctx.textAlign = 'center';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillStyle = pos === 1 ? '#ffd23e' : '#ffffff';
  ctx.fillText(pos === 1 ? '🏆 CHAMPION!' : `🏁 YOU FINISHED ${ordinal(pos)}`, W / 2, 104);
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText(`Your time ${fmtTime(race.player.finished || race.time)} · 🪙 ${race.player.coins} coins`, W / 2, 144);

  // Podium blocks with the top three karts on top.
  const blocks = [
    { kart: order[1], x: W / 2 - 300, h: 120, label: '2nd', color: '#c0c8d8' },
    { kart: order[0], x: W / 2, h: 176, label: '1st', color: '#ffd23e' },
    { kart: order[2], x: W / 2 + 300, h: 84, label: '3rd', color: '#e09a5a' },
  ];
  const baseY = 528;
  for (const b of blocks) {
    if (!b.kart) continue;
    const bob = Math.abs(Math.sin(time * 3.4 + b.h)) * 10;
    drawKart(ctx, b.x, baseY - b.h - 6 - bob, 210, b.kart.def, {
      number: race.karts.indexOf(b.kart) + 1, time, star: b.label === '1st',
    });
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x - 110, baseY - b.h, 220, b.h);
    ctx.fillStyle = 'rgba(14,18,32,0.85)';
    ctx.font = '900 42px system-ui, sans-serif';
    ctx.fillText(b.label, b.x, baseY - b.h + (b.h < 100 ? 42 : 56));
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText(b.kart.name + (b.kart.isPlayer ? ' (you)' : ''), b.x, baseY - b.h + (b.h < 100 ? 74 : 94));
  }
  // Full classification under the podium.
  panel(ctx, W / 2 - 370, 578, 740, 64, 16);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(order.map((k, i) => `${i + 1}. ${k.name}`).join('   '), W / 2, 606);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to race again · M for menu', W / 2, 632);
  // Confetti.
  const cols = ['#e63b2e', '#ffd23e', '#1299c9', '#37a355', '#ff5d8f'];
  for (let i = 0; i < 90; i++) {
    const cx = ((i * 149 + time * (30 + (i % 5) * 14)) % W + W) % W;
    const cy = ((i * 97 + time * (70 + (i % 7) * 22)) % H + H) % H;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(time * 3 + i);
    ctx.fillStyle = cols[i % cols.length];
    ctx.fillRect(-6, -3, 12, 6);
    ctx.restore();
  }
  ctx.textAlign = 'left';
}

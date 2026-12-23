// Pseudo-3D renderer: projected road segments with rumble strips and fog,
// parallax sky/hills/sea, vector-drawn scenery and karts (no image assets),
// item boxes, boost pads, coins, oil, bees, drift smoke and boost flames.
import { VIEW_W as W, VIEW_H as H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, PLAYER_Z, clamp, lerp } from './config.js';
import { segmentAt } from './track.js';

function project(p, camX, camY, camZ) {
  p.camera.x = (p.world.x || 0) - camX;
  p.camera.y = (p.world.y || 0) - camY;
  p.camera.z = (p.world.z || 0) - camZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W) / 2);
  p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_W * W) / 2);
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSky(ctx, def, skyOff, hillOff, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, def.sky[0]);
  grad.addColorStop(0.55, def.sky[1]);
  grad.addColorStop(1, def.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Sun with a soft halo.
  const sunX = W * 0.78 - (skyOff % 60), sunY = 92;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  halo.addColorStop(0, 'rgba(255,244,180,0.95)');
  halo.addColorStop(0.35, 'rgba(255,230,150,0.45)');
  halo.addColorStop(1, 'rgba(255,230,150,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = def.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 42, 0, 7); ctx.fill();
  // Clouds drift slowly; two layers for depth.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 9; i++) {
    const cx = (((i * 337 + time * (4 + i)) - skyOff * (1.6 + i * 0.22)) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = 44 + (i % 4) * 42, s = 0.7 + (i % 3) * 0.35;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62 * s, 20 * s, 0, 0, 7);
    ctx.ellipse(cx - 38 * s, cy + 7 * s, 40 * s, 15 * s, 0, 0, 7);
    ctx.ellipse(cx + 42 * s, cy + 6 * s, 44 * s, 16 * s, 0, 0, 7);
    ctx.fill();
  }
  // Far hills / mesas, then a nearer ridge.
  ridge(ctx, def.hillsFar, H * 0.52, 54, hillOff * 0.35, 0.011);
  if (def.scenery === 'bay') {
    ctx.fillStyle = def.sea;
    ctx.fillRect(0, H * 0.5, W, H * 0.055);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 26; i++) {
      const wx = (((i * 173 - hillOff * 1.2) % W) + W) % W;
      ctx.fillRect(wx, H * 0.512 + (i % 3) * 9, 34, 3);
    }
  }
  ridge(ctx, def.hillsNear, H * 0.575, 38, hillOff * 0.7, 0.017);
}

function ridge(ctx, color, base, amp, off, freq) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.62);
  for (let x = 0; x <= W; x += 16) {
    const y = base - Math.abs(Math.sin((x + off) * freq)) * amp - Math.sin((x + off) * freq * 2.7) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H * 0.62);
  ctx.closePath(); ctx.fill();
}

function drawSegment(ctx, def, seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen;
  const grass = seg.color ? def.grassA : def.grassB;
  ctx.fillStyle = seg.shortcut ? def.dirt : grass;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const r1 = p1.w * 0.14, r2 = p2.w * 0.14;
  const rum = seg.color ? def.rumbleA : def.rumbleB;
  poly(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rum);
  poly(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rum);
  poly(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, seg.color ? def.roadA : def.roadB);
  // Start/finish checker band on segment 0.
  if (seg.index === 0) {
    for (let i = 0; i < 8; i++) {
      const xa1 = lerp(p1.x - p1.w, p1.x + p1.w, i / 8), xa2 = lerp(p1.x - p1.w, p1.x + p1.w, (i + 1) / 8);
      const xb1 = lerp(p2.x - p2.w, p2.x + p2.w, i / 8), xb2 = lerp(p2.x - p2.w, p2.x + p2.w, (i + 1) / 8);
      poly(ctx, xa1, p1.y, xa2, p1.y, xb2, p2.y, xb1, p2.y, i % 2 ? '#14161c' : '#ffffff');
    }
  }
  // Lane dashes.
  if (seg.color) {
    for (const lane of [-0.34, 0.34]) {
      const lw1 = p1.w * 0.022, lw2 = p2.w * 0.022;
      poly(ctx, p1.x + p1.w * lane - lw1, p1.y, p1.x + p1.w * lane + lw1, p1.y,
        p2.x + p2.w * lane + lw2, p2.y, p2.x + p2.w * lane - lw2, p2.y, def.lane);
    }
  }
  // Boost pad: glowing chevrons across the tarmac.
  if (seg.boostPad) {
    for (let i = 0; i < 3; i++) {
      const t = i / 3;
      const yA = lerp(p1.y, p2.y, t), yB = lerp(p1.y, p2.y, t + 0.22);
      const cxA = lerp(p1.x, p2.x, t), cxB = lerp(p1.x, p2.x, t + 0.22);
      const wA = lerp(p1.w, p2.w, t) * 0.8, wB = lerp(p1.w, p2.w, t + 0.22) * 0.8;
      ctx.fillStyle = i % 2 ? '#ffd23e' : '#ff8a1e';
      ctx.beginPath();
      ctx.moveTo(cxA - wA, yA); ctx.lineTo(cxA, yA - (p1.y - p2.y) * 0.16); ctx.lineTo(cxA + wA, yA);
      ctx.lineTo(cxB + wB, yB); ctx.lineTo(cxB, yB - (p1.y - p2.y) * 0.16); ctx.lineTo(cxB - wB, yB);
      ctx.closePath(); ctx.fill();
    }
  }
  // Oil slicks shine on the road surface.
  for (const slick of seg.oil) {
    const ox = p1.x + p1.w * slick.offset, ow = p1.w * 0.34;
    ctx.fillStyle = 'rgba(18,16,28,0.88)';
    ctx.beginPath(); ctx.ellipse(ox, p1.y - 2, ow, Math.max(2, ow * 0.16), 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(120,90,220,0.5)';
    ctx.beginPath(); ctx.ellipse(ox - ow * 0.3, p1.y - 3, ow * 0.4, Math.max(1, ow * 0.07), 0, 0, 7); ctx.fill();
  }
}

// ---- vector scenery -------------------------------------------------------
const SCENERY_W = { tree: 1750, palm: 1700, house: 4200, balloon: 2200, grandstand: 8600, flags: 1200, gantry: 7000, cactus: 1150, rock: 1700, mesa: 7600, 'sign-shortcut': 1500, 'sign-boost': 1500 };

function drawScenery(ctx, kind, x, y, w, time, seed) {
  const h = w * 1.05;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'tree' || kind === 'palm') {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.34, w * 0.06, 0, 0, 7); ctx.fill();
    ctx.fillStyle = kind === 'palm' ? '#8a6238' : '#6e4a2a';
    ctx.fillRect(-w * 0.035, -h * 0.52, w * 0.07, h * 0.52);
    if (kind === 'palm') {
      ctx.strokeStyle = '#2e9e4f'; ctx.lineWidth = Math.max(2, w * 0.045); ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (0.08 + i * 0.14);
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.52);
        ctx.quadraticCurveTo(Math.cos(a) * w * 0.34, -h * 0.52 - Math.sin(a) * h * 0.3, Math.cos(a) * w * 0.52, -h * 0.52 - Math.sin(a) * h * 0.12 + h * 0.1);
        ctx.stroke();
      }
    } else {
      for (const [ox, oy, r, c] of [[0, -0.78, 0.34, '#2e8b47'], [-0.24, -0.62, 0.26, '#37a355'], [0.24, -0.62, 0.26, '#27803e'], [0, -0.58, 0.28, '#43b968']]) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(ox * w, oy * h, r * w, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#ff5d8f';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Math.sin(seed + i * 2.4) * w * 0.26, -h * (0.6 + (i % 3) * 0.12), Math.max(1.5, w * 0.028), 0, 7); ctx.fill(); }
    }
  } else if (kind === 'house') {
    ctx.fillStyle = '#fdf3e0'; ctx.fillRect(-w * 0.42, -h * 0.42, w * 0.84, h * 0.42);
    ctx.fillStyle = '#c94f2e';
    ctx.beginPath(); ctx.moveTo(-w * 0.5, -h * 0.42); ctx.lineTo(0, -h * 0.72); ctx.lineTo(w * 0.5, -h * 0.42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1299c9';
    ctx.fillRect(-w * 0.3, -h * 0.32, w * 0.18, h * 0.18);
    ctx.fillRect(w * 0.12, -h * 0.32, w * 0.18, h * 0.18);
    ctx.fillStyle = '#6e4a2a'; ctx.fillRect(-w * 0.07, -h * 0.26, w * 0.14, h * 0.26);
  } else if (kind === 'grandstand') {
    ctx.fillStyle = '#33415e'; ctx.fillRect(-w * 0.5, -h * 0.34, w, h * 0.34);
    const crowd = ['#e63b2e', '#ffd23e', '#1299c9', '#ff5d8f', '#ffffff', '#37a355', '#ff8a1e'];
    for (let row = 0; row < 4; row++) for (let i = 0; i < 26; i++) {
      ctx.fillStyle = crowd[(i * 3 + row * 5 + seed) % crowd.length];
      ctx.beginPath(); ctx.arc(-w * 0.46 + (i / 25) * w * 0.92, -h * (0.08 + row * 0.07) + Math.sin(time * 6 + i) * h * 0.006, Math.max(1.2, w * 0.013), 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#e63b2e';
    ctx.beginPath(); ctx.moveTo(-w * 0.54, -h * 0.36); ctx.lineTo(w * 0.54, -h * 0.36); ctx.lineTo(w * 0.44, -h * 0.5); ctx.lineTo(-w * 0.44, -h * 0.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(6, w * 0.055)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('TURBO TUMBLE GP', 0, -h * 0.395);
  } else if (kind === 'flags') {
    ctx.fillStyle = '#5b4632'; ctx.fillRect(-w * 0.02, -h * 0.95, w * 0.04, h * 0.95);
    const cols = ['#e63b2e', '#ffd23e', '#1299c9', '#37a355'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols[(i + seed) % 4];
      const fy = -h * (0.95 - i * 0.16), wave = Math.sin(time * 7 + i * 1.4 + seed) * w * 0.05;
      ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(w * 0.42, fy + h * 0.05 + wave); ctx.lineTo(0, fy + h * 0.11); ctx.closePath(); ctx.fill();
    }
  } else if (kind === 'balloon') {
    const bob = Math.sin(time * 0.9 + seed) * h * 0.03;
    ctx.translate(0, -h * 1.5 + bob);
    const cols = ['#e63b2e', '#ffd23e', '#1299c9', '#ffffff'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols[(i + seed) % 4];
      ctx.beginPath(); ctx.ellipse((i - 1.5) * w * 0.13, 0, w * 0.16, h * 0.34, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,40,20,0.7)'; ctx.lineWidth = Math.max(1, w * 0.008);
    ctx.beginPath(); ctx.moveTo(-w * 0.12, h * 0.3); ctx.lineTo(-w * 0.07, h * 0.48); ctx.moveTo(w * 0.12, h * 0.3); ctx.lineTo(w * 0.07, h * 0.48); ctx.stroke();
    ctx.fillStyle = '#8a6238'; ctx.fillRect(-w * 0.09, h * 0.48, w * 0.18, h * 0.13);
  } else if (kind === 'cactus') {
    ctx.fillStyle = '#2e8b57';
    roundRect(ctx, -w * 0.11, -h * 0.85, w * 0.22, h * 0.85, w * 0.11); ctx.fill();
    roundRect(ctx, -w * 0.42, -h * 0.62, w * 0.16, h * 0.34, w * 0.08); ctx.fill();
    roundRect(ctx, -w * 0.42, -h * 0.62, w * 0.34, h * 0.14, w * 0.07); ctx.fill();
    roundRect(ctx, w * 0.26, -h * 0.72, w * 0.16, h * 0.4, w * 0.08); ctx.fill();
    roundRect(ctx, w * 0.08, -h * 0.72, w * 0.34, h * 0.14, w * 0.07); ctx.fill();
    ctx.fillStyle = '#ff5d8f'; ctx.beginPath(); ctx.arc(0, -h * 0.88, w * 0.07, 0, 7); ctx.fill();
  } else if (kind === 'rock' || kind === 'mesa') {
    ctx.fillStyle = kind === 'mesa' ? '#a85638' : '#9c6a4a';
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, 0); ctx.lineTo(-w * 0.34, -h * 0.5); ctx.lineTo(-w * 0.2, -h * 0.62);
    ctx.lineTo(w * 0.26, -h * 0.62); ctx.lineTo(w * 0.42, -h * 0.4); ctx.lineTo(w * 0.5, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,180,0.35)';
    ctx.fillRect(-w * 0.34, -h * 0.44, w * 0.72, h * 0.06);
    ctx.fillRect(-w * 0.4, -h * 0.26, w * 0.82, h * 0.05);
  } else if (kind.startsWith('sign')) {
    ctx.fillStyle = '#5b4632'; ctx.fillRect(-w * 0.03, -h * 0.5, w * 0.06, h * 0.5);
    ctx.fillStyle = kind === 'sign-shortcut' ? '#37a355' : '#ff8a1e';
    roundRect(ctx, -w * 0.5, -h * 0.86, w, h * 0.38, w * 0.06); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, w * 0.02); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(7, w * 0.17)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(kind === 'sign-shortcut' ? 'SHORTCUT →' : '⚡ BOOST', 0, -h * 0.6);
  } else if (kind === 'gantry') {
    // Checkered start gantry spanning the road.
    const gh = h * 0.62;
    ctx.fillStyle = '#26304a';
    ctx.fillRect(-w * 0.52, -gh, w * 0.045, gh);
    ctx.fillRect(w * 0.475, -gh, w * 0.045, gh);
    for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#14161c' : '#ffffff';
      ctx.fillRect(-w * 0.52 + (i / 16) * w * 1.04, -gh - h * 0.1 + j * h * 0.05, w * 1.04 / 16, h * 0.05);
    }
    ctx.fillStyle = '#e63b2e';
    roundRect(ctx, -w * 0.3, -gh - h * 0.24, w * 0.6, h * 0.13, w * 0.02); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(8, w * 0.062)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('🏁 START · FINISH 🏁', 0, -gh - h * 0.145);
  }
  ctx.restore();
}

// ---- karts ----------------------------------------------------------------
export function drawKart(ctx, x, y, w, def, opts = {}) {
  const h = w * 0.72;
  ctx.save();
  ctx.translate(x, y);
  if (opts.tilt) ctx.rotate(opts.tilt);
  if (opts.spin) ctx.rotate(Math.sin(opts.spin * 18) * 0.5);
  // Shadow + boost flames behind the exhausts.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.52, w * 0.09, 0, 0, 7); ctx.fill();
  if (opts.boost) {
    for (const sx of [-0.2, 0.2]) {
      const fl = w * (0.34 + Math.random() * 0.22);
      const grad = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
      grad.addColorStop(0, '#fff6c9'); grad.addColorStop(0.4, '#ffb02e'); grad.addColorStop(1, 'rgba(230,59,46,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(sx * w - w * 0.07, -h * 0.18);
      ctx.lineTo(sx * w + w * 0.07, -h * 0.18);
      ctx.lineTo(sx * w, -h * 0.18 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wheels with hubs.
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#191c22';
    roundRect(ctx, sx * w * 0.5 - w * 0.13, -h * 0.42, w * 0.26, h * 0.42, w * 0.07); ctx.fill();
    ctx.fillStyle = '#cfd6e4';
    ctx.beginPath(); ctx.arc(sx * w * 0.5, -h * 0.2, w * 0.07, 0, 7); ctx.fill();
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(sx * w * 0.5, -h * 0.2, w * 0.038, 0, 7); ctx.fill();
  }
  // Body: nose cone visible over the seat, side pods, rear wing.
  ctx.fillStyle = def.dark;
  roundRect(ctx, -w * 0.46, -h * 0.52, w * 0.92, h * 0.4, w * 0.12); ctx.fill();
  ctx.fillStyle = def.color;
  roundRect(ctx, -w * 0.42, -h * 0.62, w * 0.84, h * 0.42, w * 0.14); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  roundRect(ctx, -w * 0.42, -h * 0.62, w * 0.84, h * 0.09, w * 0.045); ctx.fill();
  // Racing stripe + number roundel.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(0, -h * 0.38, w * 0.13, 0, 7); ctx.fill();
  ctx.fillStyle = def.dark;
  ctx.font = `900 ${Math.max(8, w * 0.17)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(opts.number ?? ''), 0, -h * 0.37);
  ctx.textBaseline = 'alphabetic';
  // Exhausts.
  ctx.fillStyle = '#8b93a5';
  for (const sx of [-0.2, 0.2]) { roundRect(ctx, sx * w - w * 0.045, -h * 0.24, w * 0.09, h * 0.1, w * 0.03); ctx.fill(); }
  // Driver: suit, arms to the wheel, helmet with visor stripe.
  ctx.fillStyle = def.dark;
  roundRect(ctx, -w * 0.2, -h * 0.86, w * 0.4, h * 0.34, w * 0.12); ctx.fill();
  ctx.strokeStyle = def.dark; ctx.lineWidth = Math.max(2, w * 0.09); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.18, -h * 0.74); ctx.lineTo(-w * 0.3, -h * 0.58); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.18, -h * 0.74); ctx.lineTo(w * 0.3, -h * 0.58); ctx.stroke();
  ctx.fillStyle = def.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 0.98, w * 0.21, 0, 7); ctx.fill();
  ctx.fillStyle = def.color;
  ctx.beginPath(); ctx.arc(0, -h * 0.98, w * 0.21, Math.PI * 1.08, Math.PI * 1.92); ctx.fill();
  ctx.fillStyle = 'rgba(20,26,40,0.9)';
  roundRect(ctx, -w * 0.16, -h * 1.02, w * 0.32, h * 0.09, w * 0.04); ctx.fill();
  // Rear wing on struts.
  ctx.fillStyle = '#26304a';
  ctx.fillRect(-w * 0.3, -h * 0.78, w * 0.05, h * 0.2);
  ctx.fillRect(w * 0.25, -h * 0.78, w * 0.05, h * 0.2);
  ctx.fillStyle = def.dark;
  roundRect(ctx, -w * 0.48, -h * 0.88, w * 0.96, h * 0.13, w * 0.04); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${Math.max(6, w * 0.085)}px system-ui, sans-serif`;
  ctx.fillText(def.name.toUpperCase(), 0, -h * 0.785);
  // Star sparkle / bubble shield.
  if (opts.star) {
    ctx.fillStyle = 'rgba(255,210,62,0.35)';
    ctx.beginPath(); ctx.arc(0, -h * 0.55, w * 0.62, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    for (let i = 0; i < 6; i++) {
      const a = (opts.time || 0) * 5 + i * 1.05;
      ctx.beginPath(); ctx.arc(Math.cos(a) * w * 0.55, -h * 0.55 + Math.sin(a) * h * 0.5, w * 0.045, 0, 7); ctx.fill();
    }
  }
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(140,220,255,0.95)'; ctx.lineWidth = Math.max(2, w * 0.03);
    ctx.fillStyle = 'rgba(140,220,255,0.18)';
    ctx.beginPath(); ctx.arc(0, -h * 0.55, w * 0.6, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(-w * 0.3, -h * 0.92, w * 0.12, w * 0.05, -0.6, 0, 7); ctx.fill();
  }
  ctx.restore();
  // Name plate floats above rival karts.
  if (opts.namePlate && w > 46) {
    ctx.font = `800 ${clamp(w * 0.17, 11, 21)}px system-ui, sans-serif`;
    const tw = ctx.measureText(def.name).width + 16;
    ctx.fillStyle = 'rgba(16,20,34,0.72)';
    roundRect(ctx, x - tw / 2, y - h * 1.32 - 24, tw, 24, 12); ctx.fill();
    ctx.fillStyle = def.color;
    ctx.beginPath(); ctx.arc(x - tw / 2 + 13, y - h * 1.32 - 12, 5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left';
    ctx.fillText(def.name, x - tw / 2 + 23, y - h * 1.32 - 5);
    ctx.textAlign = 'center';
  }
}

function drawItemBox(ctx, x, y, w, time, seed) {
  const bob = Math.sin(time * 3.2 + seed) * w * 0.09;
  const squash = 0.82 + Math.abs(Math.sin(time * 2.4 + seed)) * 0.18;
  ctx.save();
  ctx.translate(x, y - w * 0.55 + bob);
  ctx.scale(squash, 1);
  const grad = ctx.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2);
  grad.addColorStop(0, '#7be0ff'); grad.addColorStop(0.5, '#2e9be6'); grad.addColorStop(1, '#7b3fe4');
  ctx.fillStyle = grad;
  roundRect(ctx, -w / 2, -w / 2, w, w, w * 0.16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(1.5, w * 0.045); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundRect(ctx, -w / 2, -w / 2, w, w * 0.34, w * 0.16); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${w * 0.68}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, w * 0.04);
  ctx.textBaseline = 'alphabetic';
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.4, w * 0.07, 0, 0, 7); ctx.fill();
}

// ---- the frame ------------------------------------------------------------
export function renderScene(ctx, race, def, view) {
  const track = race.track;
  const player = race.player;
  const camZ = ((player.z - PLAYER_Z) % track.length + track.length) % track.length;
  const baseSeg = segmentAt(track, camZ);
  const basePct = (camZ % SEG_LEN) / SEG_LEN;
  const playerSeg = segmentAt(track, player.z);
  const playerPct = (player.z % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  const camY = playerY + CAM_H;

  drawSky(ctx, def, view.skyOff, view.hillOff, view.time);

  let maxY = H;
  let x = 0, dx = -(baseSeg.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.count];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2.1) * 0.92;
    seg.clip = maxY;
    const zOff = seg.looped ? track.length : 0;
    project(seg.p1, player.offset * ROAD_W - x, camY, camZ - zOff);
    project(seg.p2, player.offset * ROAD_W - x - dx, camY, camZ - zOff);
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawSegment(ctx, def, seg);
    maxY = seg.p1.screen.y;
    drawn.push(seg);
  }

  // Sprites, karts, boxes back-to-front so near things overlap far things.
  const kartSegs = new Map();
  for (const kart of race.karts) {
    if (kart.isPlayer) continue;
    const seg = segmentAt(track, kart.z);
    if (!kartSegs.has(seg.index)) kartSegs.set(seg.index, []);
    kartSegs.get(seg.index).push(kart);
  }
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const scale = seg.p1.screen.scale;
    const destX = (offset) => seg.p1.screen.x + (scale * offset * ROAD_W * W) / 2;
    ctx.save();
    if (seg.clip < H) { ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip(); }
    for (const spr of seg.sprites) {
      const w = (SCENERY_W[spr.kind] || 2200) * spr.scale * scale * (W / 2);
      if (w < 3 || w > 640) continue;   // too close to camera: would fill the screen
      drawScenery(ctx, spr.kind, destX(spr.offset), seg.p1.screen.y, w, view.time, seg.index);
    }
    for (const coin of seg.coins) {
      if (coin.taken) continue;
      const cw = 620 * scale * (W / 2);
      if (cw < 3) continue;
      const sq = Math.abs(Math.sin(view.time * 4 + seg.index));
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath(); ctx.ellipse(destX(coin.offset), seg.p1.screen.y - cw * 0.55, cw * 0.5 * (0.25 + sq * 0.75), cw * 0.5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#b8890f'; ctx.lineWidth = Math.max(1, cw * 0.07); ctx.stroke();
      ctx.fillStyle = '#b8890f';
      ctx.font = `900 ${cw * 0.55}px system-ui, sans-serif`; ctx.textAlign = 'center';
      if (cw > 14) ctx.fillText('¢', destX(coin.offset), seg.p1.screen.y - cw * 0.36);
    }
    for (const box of seg.boxes) {
      if (box.taken > 0) continue;
      const bw = 520 * scale * (W / 2);
      if (bw < 4) continue;
      drawItemBox(ctx, destX(box.offset), seg.p1.screen.y, bw, view.time, box.spin);
    }
    for (const kart of kartSegs.get(seg.index) || []) {
      const pct = (kart.z % SEG_LEN) / SEG_LEN;
      const kx = lerp(seg.p1.screen.x, seg.p2.screen.x, pct) +
        (lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct) * kart.offset * ROAD_W * W) / 2;
      const ky = lerp(seg.p1.screen.y, seg.p2.screen.y, pct);
      const kw = 1020 * lerp(seg.p1.screen.scale, seg.p2.screen.scale, pct) * (W / 2);
      if (kw < 5 || kw > W * 0.85) continue;
      drawKart(ctx, kx, ky, kw, kart.def, {
        number: race.karts.indexOf(kart) + 1,
        boost: kart.boostT > 0, star: kart.starT > 0, shield: kart.shield,
        spin: kart.spinT > 0 ? view.time : 0, time: view.time, namePlate: true,
        tilt: clamp((kart.aiTarget - kart.offset) * 0.12, -0.1, 0.1),
      });
    }
    ctx.restore();
    if (seg.fog > 0.02) {
      ctx.fillStyle = `rgba(216,240,255,${seg.fog * 0.55})`;
      ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    }
  }

  // Drift smoke + bees, projected simply against the player's frame.
  for (const pt of race.particles) {
    const dz = pt.z - player.z;
    if (dz < -SEG_LEN || dz > SEG_LEN * 8) continue;
    const s = CAM_DEPTH / Math.max(60, dz + PLAYER_Z);
    const px = W / 2 + (s * (pt.x - player.offset) * ROAD_W * W) / 2;
    const py = H * 0.86 - dz * 0.012;
    ctx.fillStyle = pt.color === '#ffffff' ? 'rgba(255,255,255,0.5)' : 'rgba(201,163,95,0.55)';
    ctx.beginPath(); ctx.arc(px, py, 16 * pt.size * s * 900 / 900 + 8, 0, 7); ctx.fill();
  }
  for (const bee of race.bees) {
    const dz = bee.z - player.z;
    const s = CAM_DEPTH / Math.max(80, dz + PLAYER_Z);
    const px = W / 2 + (s * (bee.offset - player.offset) * ROAD_W * W) / 2;
    const py = H * 0.62 - Math.sin(view.time * 16) * 8 - dz * 0.01;
    ctx.font = `${clamp(900 * s * 40, 18, 54)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('🐝', px, py);
  }

  // The player's own kart, big at the bottom, leaning with steering/drift.
  if (view.hidePlayer) return;
  const bounce = Math.sin(view.time * 22) * clamp(player.speed / 12000, 0, 1) * 2.2;
  const steer = player.steerVis || 0;
  drawKart(ctx, W / 2 + steer * 14, H - 18 + bounce, 296, player.def, {
    number: 1, boost: player.boostT > 0, star: player.starT > 0,
    shield: player.shield, spin: player.spinT > 0 ? view.time : 0,
    time: view.time, tilt: steer * 0.045 + (player.driftDir || 0) * 0.09,
  });
  if (player.boostT > 0) {   // speed lines sell the boost
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + view.time * 2;
      const r1 = 300 + (i % 3) * 60, r2 = r1 + 90;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H * 0.55 + Math.sin(a) * r1 * 0.55);
      ctx.lineTo(W / 2 + Math.cos(a) * r2, H * 0.55 + Math.sin(a) * r2 * 0.55);
      ctx.stroke();
    }
  }
}

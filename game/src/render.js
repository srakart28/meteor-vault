// Drawing only: world state and the current screen in, pixels out. The 1280x720
// field is scaled to fit the window and centred. Everything is drawn from the
// state each frame — bold shapes, neon on near-black, and the nearest threat
// always wearing a pulsing warning ring so the eye lands on it first.

import { COLORS, FIELD, TURRET, VAULT } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HEAD = '"Arial Black", Arial, sans-serif';
const BODY = 'Arial, sans-serif';

/** Deterministic little LCG so a meteor's rocky outline is stable frame to frame. */
function shapeRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offX = 0;
  let offY = 0;

  const starRng = createRandom(20261201);
  const stars = [];
  for (let i = 0; i < 150; i += 1) {
    stars.push({ x: starRng.range(0, FIELD.width), y: starRng.range(0, FIELD.height - 60), r: starRng.range(0.7, 2.2), p: starRng.range(0, 6.28) });
  }

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    offX = (canvas.width - FIELD.width * scale) / 2;
    offY = (canvas.height - FIELD.height * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function toField(clientX, clientY) {
    return { x: (clientX - offX) / scale, y: (clientY - offY) / scale };
  }

  function text(str, x, y, size, color, align = 'center', font = HEAD, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
    ctx.restore();
  }

  function drawSky(state) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#04050d');
    grad.addColorStop(0.7, '#0a1030');
    grad.addColorStop(1, '#131a3d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // A pale moon, top right, behind everything.
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(1150, 96, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#0a1030';
    ctx.beginPath();
    ctx.arc(1136, 86, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    for (const s of stars) {
      ctx.save();
      ctx.globalAlpha = 0.45 + 0.4 * Math.sin(state.time * 1.7 + s.p);
      ctx.fillStyle = COLORS.star;
      ctx.fillRect(s.x, s.y, s.r, s.r);
      ctx.restore();
    }
  }

  function drawVault(state) {
    const { x, groundY } = VAULT;
    // Ground strip and the vault's guarded apron.
    ctx.fillStyle = '#1a2138';
    ctx.fillRect(0, groundY, FIELD.width, FIELD.height - groundY);
    ctx.fillStyle = '#232c4a';
    ctx.fillRect(0, groundY, FIELD.width, 4);
    ctx.save();
    ctx.strokeStyle = 'rgba(57,230,255,0.35)';
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - VAULT.halfWidth, groundY + 1);
    ctx.lineTo(x + VAULT.halfWidth, groundY + 1);
    ctx.stroke();
    ctx.restore();
    // The crystal: a tall faceted shard with a bright core, pulsing gently.
    const pulse = 0.75 + 0.25 * Math.sin(state.time * 2.4);
    ctx.save();
    ctx.shadowColor = COLORS.vault;
    ctx.shadowBlur = 26 * pulse;
    ctx.fillStyle = '#146a86';
    ctx.beginPath();
    ctx.moveTo(x, 584);
    ctx.lineTo(x + 30, 640);
    ctx.lineTo(x + 22, groundY);
    ctx.lineTo(x - 22, groundY);
    ctx.lineTo(x - 30, 640);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.vault;
    ctx.beginPath();
    ctx.moveTo(x, 584);
    ctx.lineTo(x + 30, 640);
    ctx.lineTo(x, groundY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.vaultCore;
    ctx.beginPath();
    ctx.moveTo(x, 606);
    ctx.lineTo(x + 12, 644);
    ctx.lineTo(x, groundY - 8);
    ctx.lineTo(x - 12, 644);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawTurret(state) {
    const blinkOff = state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0;
    ctx.save();
    ctx.translate(TURRET.x, TURRET.y);
    // Pedestal.
    ctx.fillStyle = '#39415f';
    ctx.fillRect(-34, 8, 68, 24);
    ctx.fillStyle = '#4a5480';
    ctx.fillRect(-34, 8, 68, 6);
    if (!blinkOff) {
      // Barrel, rotated to the aim.
      ctx.save();
      ctx.rotate(state.turretAngle);
      ctx.fillStyle = COLORS.turretDark;
      ctx.fillRect(-9, -TURRET.barrel - 10, 18, TURRET.barrel + 16);
      ctx.fillStyle = COLORS.turret;
      ctx.fillRect(-6, -TURRET.barrel - 14, 12, TURRET.barrel + 12);
      ctx.restore();
      // Dome.
      ctx.fillStyle = COLORS.turret;
      ctx.beginPath();
      ctx.arc(0, 6, 21, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(0, 2, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function rockPath(m) {
    const rnd = shapeRandom(m.seed);
    ctx.beginPath();
    const points = 9;
    for (let i = 0; i < points; i += 1) {
      const a = (i / points) * Math.PI * 2;
      const r = m.radius * (0.78 + rnd() * 0.34);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawMeteor(m, isThreat, state) {
    ctx.save();
    ctx.translate(m.x, m.y);
    // Flame trail behind the fall.
    const trail = ctx.createLinearGradient(0, -m.radius * 2.6, 0, 0);
    trail.addColorStop(0, 'rgba(255,110,40,0)');
    trail.addColorStop(1, m.kind === 'golden' ? 'rgba(255,217,77,0.55)' : 'rgba(255,110,40,0.5)');
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(-m.radius * 0.55, -m.radius * 0.4);
    ctx.lineTo(0, -m.radius * 2.6 - Math.sin(state.time * 9 + m.seed) * 5);
    ctx.lineTo(m.radius * 0.55, -m.radius * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(m.angle);
    if (m.kind === 'golden') {
      ctx.shadowColor = COLORS.golden;
      ctx.shadowBlur = 22;
      ctx.fillStyle = COLORS.golden;
      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fff6c9';
      ctx.beginPath();
      ctx.arc(-5, -5, m.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else {
      rockPath(m);
      ctx.fillStyle = m.kind === 'shard' ? COLORS.shard : COLORS.rock;
      ctx.fill();
      ctx.fillStyle = COLORS.rockDark;
      const rnd = shapeRandom(m.seed + 7);
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc((rnd() - 0.5) * m.radius, (rnd() - 0.5) * m.radius, m.radius * (0.16 + rnd() * 0.14), 0, Math.PI * 2);
        ctx.fill();
      }
      if (m.kind === 'splitter') {
        ctx.strokeStyle = '#ffd23e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-m.radius * 0.7, -m.radius * 0.2);
        ctx.lineTo(-m.radius * 0.1, m.radius * 0.1);
        ctx.lineTo(m.radius * 0.5, -m.radius * 0.4);
        ctx.moveTo(-m.radius * 0.1, m.radius * 0.1);
        ctx.lineTo(m.radius * 0.2, m.radius * 0.75);
        ctx.stroke();
      }
      if (m.kind === 'armoured') {
        ctx.strokeStyle = COLORS.armoured;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(0, 0, m.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = COLORS.armouredDark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, m.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
    if (m.kind === 'armoured' && m.hp === 1) {
      text('CRACKED', m.x, m.y - m.radius - 18, 15, COLORS.armoured, 'center', BODY);
    }
    if (isThreat) {
      ctx.save();
      ctx.strokeStyle = COLORS.danger;
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(state.time * 10);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius + 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = COLORS.danger;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y - m.radius - 40);
      ctx.lineTo(m.x - 11, m.y - m.radius - 58);
      ctx.lineTo(m.x + 11, m.y - m.radius - 58);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawShieldIcon(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.8, -size * 0.55);
    ctx.lineTo(size * 0.8, size * 0.25);
    ctx.quadraticCurveTo(size * 0.8, size * 0.85, 0, size);
    ctx.quadraticCurveTo(-size * 0.8, size * 0.85, -size * 0.8, size * 0.25);
    ctx.lineTo(-size * 0.8, -size * 0.55);
    ctx.closePath();
    if (filled) {
      ctx.fillStyle = COLORS.shield;
      ctx.shadowColor = COLORS.shield;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#06351d';
      ctx.fillRect(-size * 0.14, -size * 0.5, size * 0.28, size * 1.0);
    } else {
      ctx.strokeStyle = '#3d4a6b';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPowerBadge(p) {
    ctx.save();
    ctx.translate(p.x, p.y + Math.sin(p.spin) * 3);
    ctx.fillStyle = '#0d2b1c';
    ctx.strokeStyle = COLORS.shield;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-19, -19, 38, 38, 9);
    ctx.fill();
    ctx.stroke();
    if (p.kind === 'shield') drawShieldIcon(0, 0, 11, true);
    else text(p.kind === 'rapid' ? 'R' : 'S', 0, 1, 24, COLORS.shield);
    ctx.restore();
  }

  function drawHud(state, world) {
    // Shields, top-left.
    text('SHIELDS', 34, 30, 16, COLORS.dim, 'left', BODY);
    for (let i = 0; i < Math.max(3, state.shields); i += 1) {
      const filled = i < state.shields && !(state.invuln > 0 && Math.floor(state.time * 12) % 2 === 0 && i === state.shields - 1);
      drawShieldIcon(52 + i * 44, 66, 17, filled);
    }
    // Score, top-centre, with the chain multiplier under it.
    text('SCORE', 640, 26, 16, COLORS.dim, 'center', BODY);
    text(state.score.toLocaleString('en-US'), 640, 58, 40, COLORS.text);
    const mult = world.chainMult();
    if (state.chain > 0) {
      text(`CHAIN x${mult}`, 640, 94, 22, mult >= 4 ? '#ffd94d' : '#9fd8ff');
      ctx.fillStyle = '#2a3352';
      ctx.fillRect(565, 108, 150, 7);
      ctx.fillStyle = mult >= 4 ? '#ffd94d' : '#39e6ff';
      ctx.fillRect(565, 108, 150 * Math.min(1, state.chainTimer / 2.6), 7);
    }
    // Wave, top-right.
    text('WAVE', 1246, 30, 16, COLORS.dim, 'right', BODY);
    text(String(state.wave), 1246, 62, 44, COLORS.text, 'right');
    // Active power timers, bottom-left.
    let py = FIELD.height - 62;
    for (const [kind, label] of [['rapid', 'RAPID FIRE'], ['spread', 'SPREAD SHOT']]) {
      if (state.power[kind] > 0) {
        text(`${label} ${Math.ceil(state.power[kind])}s`, 26, py, 19, COLORS.shield, 'left', BODY);
        py -= 24;
      }
    }
    if (state.banner > 0) {
      const a = Math.min(1, state.banner / 0.5);
      text(`WAVE ${state.wave}`, 640, 250, 84, '#ffffff', 'center', HEAD, a);
    }
  }

  function draw(state, screen, best, world) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offX, offY);
    if (state.shake > 0) {
      const s = state.shake * 16;
      ctx.translate(Math.sin(state.time * 91) * s, Math.cos(state.time * 83) * s);
    }

    drawSky(state);
    // The lowest falling meteor is the threat the eye should find first.
    let threat = null;
    for (const m of state.meteors) {
      if (m.kind !== 'golden' && (threat === null || m.y > threat.y)) threat = m;
    }
    for (const m of state.meteors) drawMeteor(m, m === threat, state);
    for (const p of state.powerups) drawPowerBadge(p);
    for (const b of state.bullets) {
      ctx.save();
      ctx.strokeStyle = COLORS.bullet;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.shadowColor = COLORS.bullet;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx * 0.016, b.y - b.vy * 0.016);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.restore();
    }
    drawVault(state);
    drawTurret(state);
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    }
    for (const p of state.popups) {
      text(p.text, p.x, p.y, p.size, p.color, 'center', HEAD, Math.min(1, p.life));
    }

    // Danger vignette: the screen edge warns before a low meteor lands.
    const lowThreat = threat !== null && threat.y > 470;
    if (lowThreat || state.flash > 0) {
      const a = state.flash > 0 ? 0.4 : 0.16 + 0.1 * Math.sin(state.time * 10);
      const grad = ctx.createRadialGradient(640, 360, 300, 640, 360, 720);
      grad.addColorStop(0, 'rgba(255,59,78,0)');
      grad.addColorStop(1, `rgba(255,59,78,${Math.max(0, a)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }

    if (screen !== SCREEN_TITLE) drawHud(state, world);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(3,5,12,0.45)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text('METEOR', 640, 168, 96, COLORS.turret);
      text('VAULT', 640, 258, 96, COLORS.vault);
      text('Guard the crystal. Meteors pay more the closer they fall —', 640, 348, 24, COLORS.text, 'center', BODY);
      text('let them drop, then strike. Chain kills to raise the multiplier.', 640, 380, 24, COLORS.text, 'center', BODY);
      text('MOUSE aim · CLICK / SPACE fire · A D rotate · R restart', 640, 440, 21, COLORS.dim, 'center', BODY);
      text('CLICK OR PRESS ENTER TO PLAY', 640, 512, 30, '#ffffff', 'center', HEAD, 0.7 + 0.3 * Math.sin(state.time * 4));
      if (best > 0) text(`BEST ${best.toLocaleString('en-US')}`, 640, 566, 22, COLORS.dim, 'center', BODY);
    }

    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(3,5,12,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text('PAUSED', 640, 330, 64, '#ffffff');
      text('Press P to resume', 640, 390, 22, COLORS.dim, 'center', BODY);
    }

    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(3,5,12,0.62)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text('GAME OVER', 640, 170, 84, COLORS.danger);
      text('THE VAULT HAS FALLEN', 640, 228, 22, COLORS.dim, 'center', BODY);
      text('FINAL SCORE', 640, 292, 18, COLORS.dim, 'center', BODY);
      text(state.score.toLocaleString('en-US'), 640, 336, 62, '#ffffff');
      const acc = state.stats.fired > 0 ? Math.round((100 * state.stats.hits) / state.stats.fired) : 0;
      const rows = [
        ['BEST WAVE', String(state.wave)],
        ['METEORS DOWN', String(state.stats.kills)],
        ['ACCURACY', `${acc}%`],
        ['BIGGEST CHAIN', `x${Math.min(1 + Math.floor(state.bestChain / 5), 8)} (${state.bestChain} kills)`],
        ['BEST SCORE', best.toLocaleString('en-US')],
      ];
      rows.forEach(([label, value], i) => {
        const y = 402 + i * 36;
        text(label, 600, y, 21, COLORS.dim, 'right', BODY);
        text(value, 664, y, 21, COLORS.text, 'left', BODY);
      });
      text('PRESS R TO PLAY AGAIN', 640, 616, 28, '#ffffff', 'center', HEAD, 0.7 + 0.3 * Math.sin(state.time * 4));
    }
  }

  return { draw, toField, resize };
}

// The simulation: turret, bullets, meteors, power-ups, particles and popups,
// plus the scoring rules — proximity pays up to 5x for kills close to the vault,
// chained kills raise a multiplier, and a vault hit costs a shield and resets
// the chain. No drawing and no browser in here; step() returns event flags so
// the caller can play sounds and announce screens.

import {
  BULLET, CHAIN_MULT_MAX, CHAIN_STEP, CHAIN_WINDOW, FIELD, INVULN_SECONDS,
  POINTS, POWER, START_SHIELDS, TURRET, VAULT, WAVE_CLEAR_BONUS,
} from './config.js';
import { KIND_GOLDEN, KIND_SHARD, KIND_SPLITTER, fallSpeed, meteorHp, meteorRadius, wavePlan } from './waves.js';

export const EVENT_SHOT = 'shot';
export const EVENT_KILL = 'kill';
export const EVENT_BIG_KILL = 'bigkill';
export const EVENT_VAULT_HIT = 'vaulthit';
export const EVENT_POWER = 'power';
export const EVENT_WAVE = 'wave';
export const EVENT_OVER = 'over';

const POWER_KINDS = ['rapid', 'spread', 'shield'];

export function createWorld(rng) {
  const state = {
    score: 0,
    shields: START_SHIELDS,
    wave: 0,
    turretAngle: 0,
    chain: 0,
    chainTimer: 0,
    bestChain: 0,
    meteors: [],
    bullets: [],
    particles: [],
    popups: [],
    powerups: [],
    power: { rapid: 0, spread: 0 },
    cooldown: 0,
    invuln: 0,
    shake: 0,
    flash: 0,
    banner: 0, // seconds the WAVE banner stays up
    time: 0,
    stats: { fired: 0, hits: 0, kills: 0 },
    over: false,
  };
  let queue = [];
  let waveClock = 0;
  let betweenWaves = 0;

  function chainMult() {
    return Math.min(1 + Math.floor(state.chain / CHAIN_STEP), CHAIN_MULT_MAX);
  }

  function spawnMeteor(kind, x, opts = {}) {
    const radius = opts.radius ?? meteorRadius(kind, rng);
    const meteor = {
      kind,
      x,
      y: opts.y ?? -radius - 4,
      vx: 0,
      vy: fallSpeed(kind, Math.max(1, state.wave), rng),
      radius,
      hp: meteorHp(kind),
      spin: rng.range(-0.9, 0.9),
      angle: rng.range(0, Math.PI * 2),
      seed: Math.floor(rng.next() * 1e9),
      drift: opts.drift ?? 0,
    };
    if (kind === KIND_GOLDEN) {
      meteor.vx = (opts.cross ?? 1) * rng.range(300, 360);
      meteor.vy = rng.range(46, 66);
      meteor.y = opts.y ?? rng.range(90, 190);
    } else if (opts.vx !== undefined) {
      meteor.vx = opts.vx;
      meteor.vy = opts.vy ?? meteor.vy;
    } else {
      // Lean toward the vault as it falls, harder the further out it starts.
      meteor.vx = (VAULT.x - x) * meteor.drift * 0.12;
    }
    state.meteors.push(meteor);
    return meteor;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = rng.range(0, Math.PI * 2);
      const s = rng.range(speed * 0.25, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 30,
        life: rng.range(0.3, 0.7),
        maxLife: 0.7,
        size: rng.range(2, 5),
        color,
      });
    }
  }

  function popup(x, y, text, color, size) {
    state.popups.push({ x, y, text, color, size: size ?? 22, life: 1.1 });
  }

  function startWave(n) {
    state.wave = n;
    queue = wavePlan(n, rng).slice();
    waveClock = 0;
    state.banner = 2.0;
  }

  function killMeteor(meteor, events) {
    state.stats.kills += 1;
    state.chain += 1;
    state.chainTimer = CHAIN_WINDOW;
    state.bestChain = Math.max(state.bestChain, state.chain);
    const proximity = 1 + 4 * Math.min(1, Math.max(0, (meteor.y - 60) / (VAULT.groundY - 90)));
    const gained = Math.round((POINTS[meteor.kind] * proximity * chainMult()) / 10) * 10;
    state.score += gained;
    burst(meteor.x, meteor.y, meteor.kind === KIND_GOLDEN ? '#ffd94d' : '#ff9a5c', meteor.radius > 30 ? 22 : 13, 260);
    if (proximity >= 2.5) {
      popup(meteor.x, meteor.y - meteor.radius - 8, `DANGER BONUS x${proximity.toFixed(1)}`, '#ff5d73', 24);
      events.add(EVENT_BIG_KILL);
    } else if (meteor.kind === KIND_GOLDEN) {
      popup(meteor.x, meteor.y - 24, `GOLD +${gained}`, '#ffd94d', 26);
    }
    if (meteor.kind === KIND_SPLITTER) {
      for (let i = -1; i <= 1; i += 1) {
        spawnMeteor(KIND_SHARD, meteor.x + i * 14, {
          y: meteor.y, vx: i * 90 + rng.range(-25, 25), vy: rng.range(215, 265), radius: 12,
        });
      }
    }
    if (rng.chance(POWER.dropChance)) {
      state.powerups.push({ kind: rng.pick(POWER_KINDS), x: meteor.x, y: meteor.y, vy: POWER.fallSpeed, spin: rng.range(0, 6) });
    }
    events.add(EVENT_KILL);
  }

  function vaultHit(meteor, events) {
    burst(meteor.x, VAULT.groundY - 6, '#ff3b4e', 26, 320);
    if (state.invuln > 0) return;
    state.shields -= 1;
    state.chain = 0;
    state.chainTimer = 0;
    state.invuln = INVULN_SECONDS;
    state.shake = 0.45;
    state.flash = 0.5;
    popup(VAULT.x, VAULT.groundY - 120, 'VAULT HIT!', '#ff3b4e', 30);
    events.add(EVENT_VAULT_HIT);
    if (state.shields <= 0) {
      state.over = true;
      events.add(EVENT_OVER);
    }
  }

  function collectPower(powerup, events) {
    if (powerup.kind === 'rapid') state.power.rapid = POWER.rapid;
    if (powerup.kind === 'spread') state.power.spread = POWER.spread;
    if (powerup.kind === 'shield') state.shields = Math.min(START_SHIELDS + 2, state.shields + 1);
    popup(powerup.x, powerup.y - 18, powerup.kind === 'rapid' ? 'RAPID FIRE!' : powerup.kind === 'spread' ? 'SPREAD SHOT!' : '+1 SHIELD', '#3effa8', 24);
    burst(powerup.x, powerup.y, '#3effa8', 12, 180);
    events.add(EVENT_POWER);
  }

  function fire(events) {
    const spreadCount = state.power.spread > 0 ? 3 : 1;
    const offsets = spreadCount === 3 ? [-0.11, 0, 0.11] : [0];
    for (const off of offsets) {
      const angle = state.turretAngle + off;
      const mx = TURRET.x + Math.sin(angle) * (TURRET.barrel + 6);
      const my = TURRET.y - Math.cos(angle) * (TURRET.barrel + 6);
      state.bullets.push({
        x: mx, y: my,
        vx: Math.sin(angle) * BULLET.speed,
        vy: -Math.cos(angle) * BULLET.speed,
        life: BULLET.life,
      });
      state.stats.fired += 1;
    }
    state.cooldown = state.power.rapid > 0 ? BULLET.rapidCooldown : BULLET.cooldown;
    events.add(EVENT_SHOT);
  }

  function reset() {
    state.score = 0;
    state.shields = START_SHIELDS;
    state.chain = 0;
    state.chainTimer = 0;
    state.bestChain = 0;
    state.meteors.length = 0;
    state.bullets.length = 0;
    state.particles.length = 0;
    state.popups.length = 0;
    state.powerups.length = 0;
    state.power.rapid = 0;
    state.power.spread = 0;
    state.cooldown = 0;
    state.invuln = 0;
    state.shake = 0;
    state.flash = 0;
    state.time = 0;
    state.stats.fired = 0;
    state.stats.hits = 0;
    state.stats.kills = 0;
    state.over = false;
    betweenWaves = 0;
    startWave(1);
  }

  /** Advance one fixed step. `aim` is input.aim()'s result; `firing` a boolean. */
  function step(dt, aim, firing) {
    const events = new Set();
    state.time += dt;
    if (state.banner > 0) state.banner -= dt;
    if (state.invuln > 0) state.invuln -= dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.flash > 0) state.flash -= dt;
    if (state.power.rapid > 0) state.power.rapid -= dt;
    if (state.power.spread > 0) state.power.spread -= dt;
    if (state.chainTimer > 0) {
      state.chainTimer -= dt;
      if (state.chainTimer <= 0) state.chain = 0;
    }

    // Aim: keyboard rotation is rate-limited, the mouse snaps the same frame.
    if (aim && aim.turn) {
      state.turretAngle = Math.max(-TURRET.maxTilt, Math.min(TURRET.maxTilt, state.turretAngle + aim.turn * 2.4 * dt));
    } else if (aim && typeof aim.angle === 'number') {
      state.turretAngle = Math.max(-TURRET.maxTilt, Math.min(TURRET.maxTilt, aim.angle));
    }

    if (state.cooldown > 0) state.cooldown -= dt;
    if (firing && state.cooldown <= 0 && !state.over) fire(events);

    // Spawning: run the wave's schedule; when it and the sky are empty, pay the
    // clear bonus and bring the next wave.
    if (queue.length > 0) {
      waveClock += dt;
      while (queue.length > 0 && queue[0].at <= waveClock) {
        const e = queue.shift();
        spawnMeteor(e.kind, e.x, { drift: e.drift, cross: e.cross });
      }
    } else if (state.meteors.length === 0 && !state.over) {
      betweenWaves += dt;
      if (betweenWaves > 1.4) {
        state.score += WAVE_CLEAR_BONUS * state.wave;
        betweenWaves = 0;
        startWave(state.wave + 1);
        events.add(EVENT_WAVE);
      }
    }

    for (const b of state.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
    }
    state.bullets = state.bullets.filter((b) => b.life > 0 && b.y > -20 && b.x > -20 && b.x < FIELD.width + 20);

    for (const m of state.meteors) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.angle += m.spin * dt;
    }
    for (const p of state.powerups) {
      p.y += p.vy * dt;
      p.spin += dt * 2;
    }
    state.powerups = state.powerups.filter((p) => p.y < VAULT.groundY - 6);

    // Bullet hits: meteors first (nearest the vault wins the bullet), then power-ups.
    const deadBullets = new Set();
    const deadMeteors = new Set();
    const deadPowers = new Set();
    const sorted = [...state.meteors].sort((a, b) => b.y - a.y);
    for (const b of state.bullets) {
      let consumed = false;
      for (const m of sorted) {
        if (deadMeteors.has(m)) continue;
        const dx = b.x - m.x;
        const dy = b.y - m.y;
        if (dx * dx + dy * dy <= (m.radius + BULLET.radius) * (m.radius + BULLET.radius)) {
          consumed = true;
          state.stats.hits += 1;
          m.hp -= 1;
          burst(b.x, b.y, '#ffe95e', 4, 140);
          if (m.hp <= 0) {
            deadMeteors.add(m);
            killMeteor(m, events);
          }
          break;
        }
      }
      if (!consumed) {
        for (const p of state.powerups) {
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          if (dx * dx + dy * dy <= 24 * 24) {
            consumed = true;
            deadPowers.add(p);
            collectPower(p, events);
            break;
          }
        }
      }
      if (consumed) deadBullets.add(b);
    }
    if (deadBullets.size > 0) state.bullets = state.bullets.filter((b) => !deadBullets.has(b));
    if (deadMeteors.size > 0) state.meteors = state.meteors.filter((m) => !deadMeteors.has(m));
    if (deadPowers.size > 0) state.powerups = state.powerups.filter((p) => !deadPowers.has(p));

    // Anything that lands costs a shield (unless the vault is still flashing).
    const landed = state.meteors.filter((m) => m.y + m.radius >= VAULT.groundY);
    if (landed.length > 0) {
      state.meteors = state.meteors.filter((m) => m.y + m.radius < VAULT.groundY);
      for (const m of landed) vaultHit(m, events);
    }
    // Golden meteors that cross the whole sky escape harmlessly.
    state.meteors = state.meteors.filter((m) => m.kind !== KIND_GOLDEN || (m.x > -60 && m.x < FIELD.width + 60));

    for (const p of state.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const p of state.popups) {
      p.y -= 42 * dt;
      p.life -= dt;
    }
    state.popups = state.popups.filter((p) => p.life > 0);

    return events;
  }

  return {
    state,
    reset,
    step,
    chainMult,
    // Staging hooks for the deterministic ?shot= scenes: same spawn path the
    // waves use, placed by hand.
    spawnMeteor,
    popup,
    startWaveAt(n) {
      queue = [];
      state.wave = n;
      state.banner = 0;
    },
    setQueue(events) { queue = events.slice(); waveClock = 0; },
  };
}

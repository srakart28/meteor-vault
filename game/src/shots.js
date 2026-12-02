// The deterministic screenshot scenes behind ?shot=action|escalation|danger|
// gameover (with &seed=N). Each stages a real game state through the world's
// own spawn path — placed meteors, live bullets, real score, chain and shield
// counts — and hands it to the normal renderer, so a shot is exactly what the
// game looks like mid-play and the same seed always gives the same frame.

import { BULLET, TURRET } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';
import { KIND_ARMOURED, KIND_GOLDEN, KIND_ROCK, KIND_SPLITTER } from './waves.js';

function bulletRow(state, angle, distances) {
  for (const d of distances) {
    state.bullets.push({
      x: TURRET.x + Math.sin(angle) * d,
      y: TURRET.y - Math.cos(angle) * d,
      vx: Math.sin(angle) * BULLET.speed,
      vy: -Math.cos(angle) * BULLET.speed,
      life: 1,
    });
  }
}

function rock(world, x, y, radius, kind = KIND_ROCK) {
  return world.spawnMeteor(kind, x, { y, radius, drift: 0 });
}

export function stageShot(name, world) {
  const s = world.state;
  s.time = 3.25;

  if (name === 'action') {
    world.startWaveAt(3);
    s.score = 12450;
    s.shields = 3;
    s.chain = 17;
    s.chainTimer = 2.2;
    s.turretAngle = -0.22;
    rock(world, 300, 130, 26);
    rock(world, 470, 250, 22);
    rock(world, 760, 110, 28);
    rock(world, 905, 300, 21);
    rock(world, 1080, 180, 25);
    rock(world, 585, 385, 34, KIND_SPLITTER);
    rock(world, 180, 330, 20);
    bulletRow(s, -0.22, [90, 190, 290]);
    return { screen: SCREEN_PLAY, best: 18900 };
  }

  if (name === 'escalation') {
    world.startWaveAt(7);
    s.score = 48730;
    s.shields = 2;
    s.chain = 26;
    s.chainTimer = 2.4;
    s.power.spread = 8;
    s.turretAngle = 0.14;
    rock(world, 210, 120, 27);
    rock(world, 350, 265, 22);
    rock(world, 520, 90, 34, KIND_SPLITTER);
    rock(world, 690, 230, 27, KIND_ARMOURED);
    const cracked = rock(world, 880, 330, 27, KIND_ARMOURED);
    cracked.hp = 1;
    rock(world, 1020, 140, 24);
    rock(world, 1140, 290, 21);
    rock(world, 450, 420, 19);
    rock(world, 790, 445, 23);
    const gold = world.spawnMeteor(KIND_GOLDEN, 150, { y: 150, cross: 1 });
    gold.x = 150;
    bulletRow(s, 0.03, [110, 230]);
    bulletRow(s, 0.14, [150, 270]);
    bulletRow(s, 0.25, [110, 230]);
    return { screen: SCREEN_PLAY, best: 51200 };
  }

  if (name === 'danger') {
    world.startWaveAt(5);
    s.score = 26980;
    s.shields = 1;
    s.chain = 9;
    s.chainTimer = 1.9;
    s.turretAngle = -0.5;
    // One meteor seconds from the vault, ringed as the threat; the turret is
    // already swinging onto it, and a last-second kill just paid out beside it.
    rock(world, 596, 588, 27);
    rock(world, 330, 210, 24);
    rock(world, 940, 150, 26);
    rock(world, 1085, 330, 21);
    world.popup(752, 498, 'DANGER BONUS x4.8', '#ff5d73', 27);
    world.popup(712, 448, '+2400', '#ffd94d', 22);
    bulletRow(s, -0.5, [80, 160]);
    return { screen: SCREEN_PLAY, best: 30150 };
  }

  // gameover
  world.startWaveAt(6);
  s.score = 31240;
  s.shields = 0;
  s.wave = 6;
  s.stats.fired = 412;
  s.stats.hits = 268;
  s.stats.kills = 121;
  s.bestChain = 23;
  s.over = true;
  rock(world, 260, 140, 25);
  rock(world, 1010, 210, 28);
  rock(world, 830, 90, 20);
  return { screen: SCREEN_OVER, best: 31240 };
}

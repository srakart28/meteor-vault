// Every fixed number the game runs on: the field, the turret, the vault, and the
// tuning for fire rate, meteor fall speeds and scoring. Nothing here changes at
// runtime; balance tweaks happen in this one file.

export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step, in seconds: the world advances in these and only these. */
export const STEP = 1 / 60;

/** The crystal vault sits at the bottom centre; the turret guards it from a pedestal. */
export const VAULT = { x: 640, groundY: 700, halfWidth: 150 };
export const TURRET = { x: 640, y: 668, barrel: 46, maxTilt: 1.31 }; // maxTilt in radians from straight up

export const START_SHIELDS = 3;

/** Seconds of invulnerability (and shield-icon blink) after the vault takes a hit. */
export const INVULN_SECONDS = 1.6;

/** Bullets: speed in px/s and the gap between shots, normal and under Rapid Fire. */
export const BULLET = { speed: 980, radius: 5, cooldown: 0.115, rapidCooldown: 0.055, life: 1.4 };

/** Power-up durations in seconds (Shield Restore is instant and has no timer). */
export const POWER = { rapid: 9, spread: 11, dropChance: 0.09, fallSpeed: 120 };

/** Base points per meteor kind, before proximity and chain multipliers. */
export const POINTS = { rock: 100, shard: 40, splitter: 150, armoured: 200, golden: 1000 };

/** A kill this many seconds after the previous one keeps the chain alive. */
export const CHAIN_WINDOW = 2.6;
/** Every this many chained kills raises the chain multiplier by one, up to CHAIN_MULT_MAX. */
export const CHAIN_STEP = 5;
export const CHAIN_MULT_MAX = 8;

/** Bonus for clearing a wave, multiplied by the wave number. */
export const WAVE_CLEAR_BONUS = 250;

/** localStorage key for the best score. */
export const BEST_KEY = 'meteor-vault-best';

/** The neon palette: one place so every sprite and HUD element agrees. */
export const COLORS = {
  sky: '#05070f',
  star: '#aebfff',
  vault: '#39e6ff',
  vaultCore: '#c8fbff',
  turret: '#ffd23e',
  turretDark: '#b97f16',
  bullet: '#ffe95e',
  rock: '#c65b39',
  rockDark: '#7e3018',
  shard: '#e07a4a',
  armoured: '#9fb4c8',
  armouredDark: '#54687e',
  golden: '#ffd94d',
  shield: '#3effa8',
  danger: '#ff3b4e',
  text: '#f4f7ff',
  dim: '#8fa3c8',
};

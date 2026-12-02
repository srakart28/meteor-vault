// Wave plans: for each numbered wave, a timed list of meteor spawns arranged in
// readable patterns — streams down one column, fans across the sky, splitter
// and armoured specials, and one fast golden meteor per wave from wave 2 on.
// Later waves fall faster and pack tighter; the pattern shapes stay readable.

export const KIND_ROCK = 'rock';
export const KIND_SHARD = 'shard';
export const KIND_SPLITTER = 'splitter';
export const KIND_ARMOURED = 'armoured';
export const KIND_GOLDEN = 'golden';

const PATTERNS = ['stream', 'fan', 'rain', 'stream', 'fan'];

/**
 * Build the spawn schedule for `wave`: a list of {at, kind, x, drift} sorted by
 * `at` (seconds after the wave starts). `drift` is how hard the meteor leans
 * toward the vault while it falls.
 */
export function wavePlan(wave, rng) {
  const events = [];
  const count = 7 + wave * 2;
  const gap = Math.max(0.42, 1.15 - wave * 0.07);
  let t = 0.8;
  let made = 0;
  let patternIndex = (wave - 1) % PATTERNS.length;

  while (made < count) {
    const pattern = PATTERNS[patternIndex % PATTERNS.length];
    patternIndex += 1;
    if (pattern === 'stream') {
      const x = rng.range(140, 1140);
      const n = Math.min(rng.int(3, 4), count - made);
      for (let i = 0; i < n; i += 1) {
        events.push({ at: t, kind: KIND_ROCK, x: x + rng.range(-26, 26), drift: rng.range(0.05, 0.2) });
        t += gap * 0.55;
        made += 1;
      }
    } else if (pattern === 'fan') {
      const n = Math.min(rng.int(3, 5), count - made);
      const centre = rng.range(340, 940);
      for (let i = 0; i < n; i += 1) {
        events.push({ at: t, kind: KIND_ROCK, x: centre + (i - (n - 1) / 2) * 130, drift: rng.range(0.05, 0.18) });
        made += 1;
      }
      t += gap * 1.5;
    } else {
      const n = Math.min(rng.int(2, 3), count - made);
      for (let i = 0; i < n; i += 1) {
        events.push({ at: t, kind: KIND_ROCK, x: rng.range(90, 1190), drift: rng.range(0.04, 0.22) });
        t += gap * 0.8;
        made += 1;
      }
    }
    // Specials join the mix as the waves climb.
    if (wave >= 3 && made >= 3 && rng.chance(0.55)) {
      events.push({ at: t, kind: KIND_SPLITTER, x: rng.range(200, 1080), drift: rng.range(0.05, 0.15) });
      t += gap;
      made += 1;
    }
    if (wave >= 4 && rng.chance(0.45)) {
      events.push({ at: t, kind: KIND_ARMOURED, x: rng.range(200, 1080), drift: rng.range(0.04, 0.12) });
      t += gap;
      made += 1;
    }
    t += gap * rng.range(0.4, 1.1);
  }

  if (wave >= 2) {
    const fromLeft = rng.chance(0.5);
    events.push({
      at: rng.range(4, Math.max(5, t - 2)),
      kind: KIND_GOLDEN,
      x: fromLeft ? -30 : 1310,
      drift: 0,
      cross: fromLeft ? 1 : -1,
    });
  }

  events.sort((a, b) => a.at - b.at);
  return events;
}

/** Fall speed in px/s for a meteor of `kind` on `wave`, with the seeded jitter baked in at spawn. */
export function fallSpeed(kind, wave, rng) {
  const base = 58 + wave * 8;
  if (kind === KIND_SHARD) return rng.range(215, 265);
  if (kind === KIND_GOLDEN) return rng.range(40, 60);
  if (kind === KIND_ARMOURED) return rng.range(base * 0.7, base * 0.85);
  if (kind === KIND_SPLITTER) return rng.range(base * 0.85, base * 1.0);
  return rng.range(base, base * 1.35);
}

export function meteorRadius(kind, rng) {
  if (kind === KIND_SPLITTER) return 34;
  if (kind === KIND_ARMOURED) return 27;
  if (kind === KIND_GOLDEN) return 17;
  if (kind === KIND_SHARD) return 12;
  return rng.range(19, 30);
}

export function meteorHp(kind) {
  return kind === KIND_ARMOURED ? 2 : 1;
}

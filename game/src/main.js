// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between title, play, paused and game over; R restarts instantly from the
// game-over screen.
//
// ?seed=N fixes the meteor patterns. ?shot=action|escalation|danger|gameover
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_POWER, EVENT_SHOT, EVENT_VAULT_HIT, EVENT_WAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

if (shot !== null) {
  const scene = stageShot(shot, world);
  let painted = 0;
  const paint = () => {
    renderer.draw(world.state, scene.screen, scene.best, world);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas, renderer.toField);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    input.clear();
    screen = SCREEN_PLAY;
    audio.wave();
    announce(`Playing. Wave 1. ${world.state.shields} shields.`);
  }

  function endGame() {
    input.clear();
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.gameOver();
    announce(`Game over. Score ${world.state.score}. Best ${best}. Press R to play again.`);
  }

  // A small read-only window onto the game, handy for automated play-tests.
  window.__mv = {
    snapshot: () => ({
      screen,
      score: world.state.score,
      shields: world.state.shields,
      wave: world.state.wave,
      meteors: world.state.meteors.length,
      over: world.state.over,
    }),
  };

  function frame(now) {
    requestAnimationFrame(frame);
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > MAX_FRAME) elapsed = MAX_FRAME;

    if (screen === SCREEN_TITLE) {
      world.state.time += elapsed;
      if (input.take(ACTION_CONFIRM)) {
        audio.unlock();
        startGame();
      }
    } else if (screen === SCREEN_PLAY) {
      if (input.take(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
      } else {
        accumulator += elapsed;
        while (accumulator >= STEP) {
          accumulator -= STEP;
          const events = world.step(STEP, input.aim(), input.firing());
          if (events.has(EVENT_SHOT)) audio.shoot();
          if (events.has(EVENT_VAULT_HIT)) audio.vaultHit();
          if (events.has(EVENT_POWER)) audio.power();
          if (events.has(EVENT_WAVE)) {
            audio.wave();
            announce(`Wave ${world.state.wave}.`);
          }
          if (events.has(EVENT_OVER)) {
            endGame();
            break;
          }
        }
      }
    } else if (screen === SCREEN_PAUSED) {
      if (input.take(ACTION_PAUSE) || input.take(ACTION_CONFIRM)) screen = SCREEN_PLAY;
    } else if (screen === SCREEN_OVER) {
      world.state.time += elapsed;
      if (input.take(ACTION_RESTART) || input.take(ACTION_CONFIRM)) startGame();
    }

    renderer.draw(world.state, screen, best, world);
  }
  requestAnimationFrame(frame);
}

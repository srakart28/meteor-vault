// Keyboard and mouse, read as one snapshot per frame: where the player is
// aiming (an angle for the turret, or null when neither device has spoken),
// whether fire is held, and which one-shot actions (confirm, restart, pause)
// were pressed since the last frame.

import { TURRET, VAULT } from './config.js';

export const ACTION_CONFIRM = 'confirm';
export const ACTION_RESTART = 'restart';
export const ACTION_PAUSE = 'pause';

export function createInput(canvas, toField) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, seen: false, down: false };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Enter' || event.code === 'Space') pressed.add(ACTION_CONFIRM);
    if (event.code === 'KeyR') pressed.add(ACTION_RESTART);
    if (event.code === 'KeyP' || event.code === 'Escape') pressed.add(ACTION_PAUSE);
    if (event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => { keys.clear(); mouse.down = false; });

  canvas.addEventListener('pointermove', (event) => {
    const p = toField(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.seen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toField(event.clientX, event.clientY);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.seen = true;
    mouse.down = true;
    pressed.add(ACTION_CONFIRM);
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    /** Aim for this frame: {turn} from the keys, {angle} from the mouse, or null. */
    aim() {
      let turn = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) turn -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) turn += 1;
      if (turn !== 0) return { turn };
      if (mouse.seen && mouse.y < TURRET.y - 12) {
        return { angle: Math.atan2(mouse.x - VAULT.x, TURRET.y - mouse.y) };
      }
      return null;
    },
    firing() {
      return mouse.down || keys.has('Space');
    },
    /** True once per press of the named action; reading it consumes it. */
    take(action) {
      const had = pressed.has(action);
      pressed.delete(action);
      return had;
    },
    /** Drop every queued press — used on screen changes so a click made while
     * playing cannot leak through and instantly skip the game-over screen. */
    clear() {
      pressed.clear();
    },
  };
}

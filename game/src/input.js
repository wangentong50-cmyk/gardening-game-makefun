// Keyboard and mouse: clicks become logical garden coordinates, keys become
// tool switches and the end-day command. Nothing here knows the rules.
import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;
export const ACTION_SELL = 16;

export function createInput(canvas, onClick) {
  let actions = 0;
  let mouse = null;

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    mouse = toLogical(event);
  });
  canvas.addEventListener('mouseleave', () => {
    mouse = null;
  });
  canvas.addEventListener('click', (event) => {
    onClick(toLogical(event));
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'enter' || key === ' ') { actions |= ACTION_CONFIRM; event.preventDefault(); }
    else if (key === 'p' || key === 'escape') actions |= ACTION_PAUSE;
    else if (key === 'e') actions |= ACTION_END_DAY;
    else if (key === 'm') actions |= ACTION_MUTE;
    else if (key === 's') actions |= ACTION_SELL;
  });

  return {
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    mouse() {
      return mouse;
    },
  };
}

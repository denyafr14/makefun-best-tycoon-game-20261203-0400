// Keyboard and pointer input. One-shot presses (start, pause, end day, mute,
// build hotkeys) are queued and taken once by the loop, so a press between two
// frames is never lost and never counted twice. Pointer clicks and the hover
// position are kept in logical playfield coordinates.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const END_DAY = new Set(['KeyE']);
const MUTE = new Set(['KeyM']);
const BUILD_KEYS = { Digit1: 'cart', Digit2: 'tea', Digit3: 'dumpling', Digit4: 'ramen' };

export function createInput(canvas, toLogical) {
  let actions = 0;
  let buildKey = null;
  const clicks = [];
  const mouse = { x: -1, y: -1 };

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (END_DAY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (Object.hasOwn(BUILD_KEYS, event.code)) {
      if (!event.repeat) buildKey = BUILD_KEYS[event.code];
    } else return;
    event.preventDefault();
  });

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return toLogical(event.clientX - rect.left, event.clientY - rect.top);
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = point(event);
    mouse.x = p.x;
    mouse.y = p.y;
    clicks.push(p);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = point(event);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.x = -1;
    mouse.y = -1;
  });
  // A key released while the tab is hidden never sends keyup: nothing held here needs it.

  return {
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The build hotkey pressed since the last call, or null. */
    takeBuildKey() {
      const taken = buildKey;
      buildKey = null;
      return taken;
    },
    /** The clicks since the last call, oldest first. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    mouse,
  };
}

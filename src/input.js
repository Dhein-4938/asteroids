/**
 * Keyboard + touch input.
 * Exports a `keys` object; query keys[key] to check if it's held down.
 * Also exports `wasPressed(key)` for single-frame press detection.
 */

export const keys = {};

const pressedThisFrame  = new Set();
const releasedThisFrame = new Set();

window.addEventListener('keydown', e => {
  if (!keys[e.key]) pressedThisFrame.add(e.key);
  keys[e.key] = true;
  // Prevent default browser actions for game keys
  if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.key)) {
    e.preventDefault();
  }
});

window.addEventListener('keyup', e => {
  keys[e.key] = false;
  releasedThisFrame.add(e.key);
});

/** Returns true only on the first frame a key is pressed. */
export function wasPressed(key) {
  return pressedThisFrame.has(key);
}

/** Returns true only on the first frame a key is released. */
export function wasReleased(key) {
  return releasedThisFrame.has(key);
}

/** Call once per frame at the END of the update step. */
export function clearFrameState() {
  pressedThisFrame.clear();
  releasedThisFrame.clear();
}

// ── Touch controls ──────────────────────────────────────────────────────
export function initTouchControls() {
  const hasTouchSupport = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (!hasTouchSupport) return;

  const touchControls = document.getElementById('touch-controls');
  if (touchControls) touchControls.classList.add('visible');

  document.querySelectorAll('.touch-btn').forEach(btn => {
    const key = btn.dataset.key;

    const press = e => {
      e.preventDefault();
      btn.classList.add('pressed');
      if (!keys[key]) pressedThisFrame.add(key);
      keys[key] = true;
    };

    const release = e => {
      e.preventDefault();
      btn.classList.remove('pressed');
      keys[key] = false;
      releasedThisFrame.add(key);
    };

    btn.addEventListener('touchstart', press,   { passive: false });
    btn.addEventListener('touchend',   release,  { passive: false });
    btn.addEventListener('touchcancel', release, { passive: false });
    // Also support mouse for desktop testing
    btn.addEventListener('mousedown', press);
    btn.addEventListener('mouseup',   release);
  });
}

// Steering with a finger, a mouse or the keyboard. `steer` goes from -1 (left) to 1 (right).
const KEYS = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
const clamp = (value, limit) => Math.min(limit, Math.max(-limit, value));

export function createInput(surface) {
  const held = new Set();
  let anchor = null;
  let drag = 0;

  surface.addEventListener('pointerdown', (event) => {
    surface.setPointerCapture(event.pointerId);
    anchor = event.clientX;
    drag = 0;
  });
  surface.addEventListener('pointermove', (event) => {
    if (anchor === null) return;
    const reach = Math.min(window.innerWidth, window.innerHeight) * 0.15;
    const offset = event.clientX - anchor;
    // The anchor follows a long swipe, so turning back always answers at once.
    if (Math.abs(offset) > reach) anchor = event.clientX - Math.sign(offset) * reach;
    drag = clamp(offset / reach, 1);
  });
  const release = () => { anchor = null; drag = 0; };
  surface.addEventListener('pointerup', release);
  surface.addEventListener('pointercancel', release);
  window.addEventListener('keydown', ({ code }) => { if (code in KEYS) held.add(code); });
  window.addEventListener('keyup', ({ code }) => held.delete(code));
  window.addEventListener('blur', () => held.clear());

  return {
    get steer() {
      const pressed = [...held].reduce((sum, code) => sum + KEYS[code], 0);
      return clamp(pressed || drag, 1);
    },
  };
}

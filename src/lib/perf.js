// Keeps the animations smooth on slow devices: a canvas asks `gate(now)` at the start of every frame and skips the frame when
// the device is struggling, so the page itself (scrolling, clicks, the audio player) never stalls.
const weak = typeof navigator !== 'undefined' && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4);

export function createGate() {
  let slow = weak;       // 30 frames a second on weak devices from the start
  let last = 0; let skip = false; let avg = 16.7; let seen = 0;
  return (now) => {
    const gap = now - last; last = now;
    if (gap > 0 && gap < 250) {
      avg = avg * 0.9 + (slow ? gap / 2 : gap) * 0.1;   // what one full-rate frame costs us
      seen += 1;
      if (!slow && seen > 45 && avg > 22) slow = true;   // cannot hold ~45 fps → drop to 30 and stay there
    }
    if (!slow) return false;
    skip = !skip;
    return skip;
  };
}

// one callback per animation frame for resize bursts
export const onResizeSoon = (fn) => {
  let id = 0;
  const handler = () => { cancelAnimationFrame(id); id = requestAnimationFrame(fn); };
  window.addEventListener('resize', handler);
  return () => { cancelAnimationFrame(id); window.removeEventListener('resize', handler); };
};

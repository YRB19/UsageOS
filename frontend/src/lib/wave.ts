/**
 * Liquid "wave" theme transition.
 * The new theme is revealed through a clip-path polygon that grows out of the toggle button.
 * Its edge wobbles like a thick liquid, then settles as it covers the screen.
 */
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export const WAVE_MS = 1700;
let running = false;

function frame(t: number, cx: number, cy: number, maxR: number, points: number): string {
  const R = maxR * easeInOut(t);
  const amp = 0.02 + 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.9);
  const coords: string[] = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const wobble =
      0.55 * Math.sin(3 * a + 5.2 * t + 0.7) +
      0.3 * Math.sin(5 * a - 7 * t + 2.1) +
      0.15 * Math.sin(8 * a + 11 * t);
    const r = R * (1 + amp * wobble);
    coords.push(`${(cx + Math.cos(a) * r).toFixed(1)}px ${(cy + Math.sin(a) * r).toFixed(1)}px`);
  }
  return `polygon(${coords.join(',')})`;
}

export function runThemeWave(origin: { x: number; y: number }, apply: () => void): void {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!doc.startViewTransition || reduce || running) {
    apply();
    return;
  }
  running = true;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const maxR = Math.hypot(Math.max(origin.x, w - origin.x), Math.max(origin.y, h - origin.y)) * 1.32 + 40;

  const transition = doc.startViewTransition(apply);
  transition.ready
    .then(() => {
      const steps = 60;
      const keyframes = Array.from({ length: steps + 1 }, (_, i) => ({
        clipPath: frame(i / steps, origin.x, origin.y, maxR, 72),
      }));
      const anim = document.documentElement.animate(keyframes, {
        duration: WAVE_MS,
        easing: 'linear',
        fill: 'forwards',
        pseudoElement: '::view-transition-new(root)',
      } as KeyframeAnimationOptions);
      anim.finished.finally(() => {
        running = false;
      });
    })
    .catch(() => {
      running = false;
    });
}

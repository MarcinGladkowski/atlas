import { useEffect, useRef } from 'react';

/** Offset from the cursor tip, so the scooter sits just below and right of it. */
const OFFSET_X = 14;
const OFFSET_Y = 18;
/** How quickly the scooter catches up with the cursor (0 to 1, higher is faster). */
const EASE = 0.2;
/** Maximum lean in degrees while moving sideways. */
const MAX_TILT = 10;

/**
 * A little electric scooter that follows the mouse pointer across the page.
 * It ignores mouse events, so clicks still reach what is underneath.
 * Only shown on devices with a fine pointer (a mouse or trackpad), not on touch screens.
 */
export function Scooter() {
  const wrap = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const target = { x: 0, y: 0 };
    const pos = { x: 0, y: 0 };
    let tilt = 0;
    let facing = 1;
    let shown = false;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      target.x = e.clientX + OFFSET_X;
      target.y = e.clientY + OFFSET_Y;
      if (!shown) {
        pos.x = target.x;
        pos.y = target.y;
        shown = true;
      }
      setVisible(true);
    };
    const setVisible = (v: boolean) => {
      if (wrap.current) wrap.current.style.opacity = v ? '1' : '0';
    };

    const tick = () => {
      const dx = target.x - pos.x;
      const dy = target.y - pos.y;
      pos.x += dx * EASE;
      pos.y += dy * EASE;

      if (Math.abs(dx) > 0.5) facing = dx < 0 ? -1 : 1;
      const wantTilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, dx * 0.5));
      tilt += (wantTilt - tilt) * 0.15;

      if (wrap.current) wrap.current.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      if (body.current) body.current.style.transform = `scaleX(${facing}) rotate(${tilt}deg)`;
      raf = requestAnimationFrame(tick);
    };

    const onLeave = () => setVisible(false);
    const onEnter = () => setVisible(true);
    const root = document.documentElement;

    window.addEventListener('mousemove', onMove);
    root.addEventListener('mouseleave', onLeave);
    root.addEventListener('mouseenter', onEnter);
    setVisible(false);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      root.removeEventListener('mouseleave', onLeave);
      root.removeEventListener('mouseenter', onEnter);
    };
  }, []);

  return (
    <div
      ref={wrap}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[60] opacity-0 transition-opacity duration-200"
    >
      <div ref={body} className="origin-center">
        <svg width="48" height="40" viewBox="0 0 48 40" className="drop-shadow-md">
          {/* deck */}
          <rect x="9" y="27" width="26" height="3" rx="1.5" fill="#57534e" />
          {/* stem and handlebar */}
          <path d="M35 27 L36 8" stroke="#44403c" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M32 8 L41 7" stroke="#44403c" strokeWidth="2.5" strokeLinecap="round" />
          {/* battery pack with a bolt */}
          <rect x="14" y="20" width="13" height="7" rx="1.5" fill="#10b981" />
          <path d="M21.5 21.5 L19.5 24.5 H21 L20 26.5 L22.5 23.5 H21 Z" fill="#ecfdf5" />
          {/* wheels */}
          <circle cx="11" cy="32" r="6" fill="#292524" />
          <circle cx="11" cy="32" r="2" fill="#a8a29e" />
          <circle cx="38" cy="32" r="6" fill="#292524" />
          <circle cx="38" cy="32" r="2" fill="#a8a29e" />
        </svg>
      </div>
    </div>
  );
}

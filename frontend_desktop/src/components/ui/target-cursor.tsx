// Spinning corner brackets that lock onto whatever can be clicked.
// Idle spin is pure CSS; JavaScript only runs while the mouse moves.
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

const SELECTOR = ".cursor-target, button, a, input, select, textarea, [role='button'], [onclick], .group";
const FREE = 18; // half the size of the resting frame
const PAD = 3;
const CORNER = 12;
const CORNERS = [
  'border-r-0 border-b-0',
  'border-l-0 border-b-0',
  'border-l-0 border-t-0',
  'border-r-0 border-t-0'
];

// Touch screens have no cursor, and some people ask for less motion.
const wanted = () =>
  window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function TargetCursor() {
  const [enabled] = useState(wanted);
  const dot = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const release = useRef(() => {});
  const { pathname } = useLocation();

  useEffect(() => {
    if (!enabled) return undefined;
    const box = frame.current!;
    const spinner = box.firstElementChild as HTMLElement;
    const corners = Array.from(spinner.children) as HTMLElement[];
    let target: Element | null = null;
    let x = -100;
    let y = -100;
    let queued = 0;

    const move = (el: HTMLElement, left: number, top: number) => {
      el.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    };

    const shape = (w: number, h: number) => {
      move(corners[0], -w, -h);
      move(corners[1], w - CORNER, -h);
      move(corners[2], w - CORNER, h - CORNER);
      move(corners[3], -w, h - CORNER);
    };

    const draw = () => {
      queued = 0;
      move(dot.current!, x, y);
      if (target && !target.isConnected) release.current();
      if (!target) {
        move(box, x, y);
        return;
      }
      const r = target.getBoundingClientRect();
      move(box, r.left + r.width / 2, r.top + r.height / 2);
      shape(r.width / 2 + PAD, r.height / 2 + PAD);
    };
    const schedule = () => {
      if (!queued) queued = requestAnimationFrame(draw);
    };

    const lock = (next: Element | null) => {
      if (next === target) return;
      target = next;
      box.classList.toggle('tc-locked', Boolean(next));
      if (!next) shape(FREE, FREE);
      schedule();
    };
    release.current = () => lock(null);

    const onMove = (e: PointerEvent) => {
      x = e.clientX;
      y = e.clientY;
      box.style.opacity = dot.current!.style.opacity = '1';
      // The frame only needs redrawing when it follows the mouse; a locked one stays put.
      if (target) move(dot.current!, x, y);
      else schedule();
    };
    const onOver = (e: MouseEvent) => lock((e.target as Element).closest?.(SELECTOR) || null);
    const onScroll = () => target && schedule();
    const onLeave = () => { box.style.opacity = dot.current!.style.opacity = '0'; };

    shape(FREE, FREE);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('mouseover', onOver, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('click', schedule, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);

    return () => {
      cancelAnimationFrame(queued);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('mouseover', onOver);
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('click', schedule);
      document.documentElement.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled]);

  // The locked element belongs to the old page.
  useEffect(() => release.current(), [pathname]);

  if (!enabled) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[9999] mix-blend-difference">
      <div ref={dot} className="absolute -left-0.5 -top-0.5 h-1 w-1 rounded-full bg-white opacity-0" />
      <div ref={frame} className="tc-frame absolute left-0 top-0 opacity-0">
        <div className="tc-spin">
          {CORNERS.map((edges) => (
            <span key={edges} className={`tc-corner absolute left-0 top-0 h-3 w-3 border-[3px] border-white ${edges}`} />
          ))}
        </div>
      </div>
    </div>
  );
}

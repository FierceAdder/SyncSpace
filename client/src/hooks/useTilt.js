import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../utils/motion';

// Leans an element towards the pointer while it is over the parent, easing
// after it rather than sticking to it
export default function useTilt(degrees = 5) {
  const ref = useRef(null);

  useEffect(() => {
    if (prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const el = ref.current;
    const area = el.parentElement;
    let frame = 0, x = 0, y = 0, toX = 0, toY = 0;

    const step = () => {
      x += (toX - x) * 0.09;
      y += (toY - y) * 0.09;
      const moving = Math.abs(toX - x) + Math.abs(toY - y) > 0.01;
      el.style.transform = moving || toX || toY ? `perspective(1400px) rotateX(${y}deg) rotateY(${x}deg)` : '';
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    const aim = (nextX, nextY) => {
      toX = nextX;
      toY = nextY;
      frame ||= requestAnimationFrame(step);
    };
    const move = (e) => {
      const box = area.getBoundingClientRect();
      aim(((e.clientX - box.left) / box.width - 0.5) * 2 * degrees, (0.5 - (e.clientY - box.top) / box.height) * 2 * degrees);
    };
    const leave = () => aim(0, 0);

    area.addEventListener('pointermove', move);
    area.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener('pointermove', move);
      area.removeEventListener('pointerleave', leave);
    };
  }, [degrees]);

  return ref;
}

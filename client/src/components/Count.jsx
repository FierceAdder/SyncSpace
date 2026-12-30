import { useEffect, useRef } from 'react';
import { EASE_OUT, prefersReducedMotion } from '../utils/motion';

// A number that rolls up or down when it changes, and stays still on mount
export default function Count({ value }) {
  const ref = useRef(null);
  const previous = useRef(value);

  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (from === value || prefersReducedMotion()) return;
    ref.current.animate(
      [{ opacity: 0, transform: `translateY(${value > from ? 70 : -70}%)` }, { opacity: 1, transform: 'none' }],
      { duration: 220, easing: EASE_OUT }
    );
  }, [value]);

  return <span ref={ref} className="count">{value}</span>;
}

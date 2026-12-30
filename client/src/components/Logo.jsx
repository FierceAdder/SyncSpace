// Three books on a shelf, the last one highlighted
export default function Logo({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="2" y="3" width="5" height="18" rx="1" fill="currentColor" />
      <rect x="8.5" y="6" width="4" height="15" rx="1" fill="currentColor" />
      <rect x="15.4" y="4.6" width="4.6" height="16.6" rx="1" fill="var(--color-mark)" transform="rotate(-12 17.7 21)" />
    </svg>
  );
}

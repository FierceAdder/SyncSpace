import './JoinCode.css';

// Dots until shown. Keyed by character, so the code rolls in letter by letter.
export default function JoinCode({ code = '', shown }) {
  return (
    <span className="join-code-value" role="img" aria-label={shown ? `Join code ${[...code].join(' ')}` : 'Join code hidden'}>
      {[...code].map((char, i) => (
        <span key={`${shown ? code : ''}-${i}`} style={{ animationDelay: `${i * 0.04}s` }}>{shown ? char : '•'}</span>
      ))}
    </span>
  );
}

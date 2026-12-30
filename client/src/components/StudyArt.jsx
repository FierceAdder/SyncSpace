import './StudyArt.css';

// Drawn study material for the landing and login pages. Decorative, so hidden
// from screen readers; the text beside each piece says what it is.

export function ExamPaper() {
  return (
    <div className="art-paper" aria-hidden="true">
      <div className="art-paper-head">
        <span>CS301 Operating Systems</span>
        <span>Midterm 2025</span>
      </div>
      <ol>
        <li>Define internal fragmentation and give one example.</li>
        <li>A process has 32-bit addresses and 4 KB pages. <span className="art-stroke">How many entries are in its page table?</span></li>
        <li>Compare FIFO and LRU on the reference string 1 2 3 4 1 2 5.</li>
        <li>Explain how a TLB hit avoids a second memory access.</li>
      </ol>
    </div>
  );
}

export function LectureBoard() {
  return (
    <svg className="art-board" viewBox="0 0 320 180" aria-hidden="true">
      <rect width="320" height="180" fill="#1f3b34" />
      <g fill="none" stroke="#e6ece4" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path pathLength="1" d="M26 58h34v84H26zM26 79h34M26 100h34M26 121h34" />
        <path pathLength="1" d="M134 46h46v96h-46zM134 70h46M134 94h46M134 118h46M157 46v96" />
        <path pathLength="1" d="M254 58h40v84h-40zM254 86h40M254 114h40" />
        <path pathLength="1" className="art-arrow" stroke="#f3dc4b" strokeWidth="2.2" d="M62 89C90 89 100 82 130 82M124 77l7 5-7 6" />
        <path pathLength="1" className="art-arrow" stroke="#f3dc4b" strokeWidth="2.2" d="M182 82c30 0 38 46 68 46M244 122l7 6-8 5" />
      </g>
      <g fill="#e6ece4" fontFamily="var(--font-mono)" fontSize="10" textAnchor="middle">
        <text x="43" y="46">pages</text>
        <text x="157" y="34">page table</text>
        <text x="274" y="46">frames</text>
        <text x="145.500" y="86">1</text>
        <text x="168.500" y="86">7</text>
      </g>
    </svg>
  );
}

export function IndexCard() {
  return (
    <div className="art-card" aria-hidden="true">
      <b>Eigenvectors</b>
      <span>A vector the matrix only stretches</span>
      <span>Av = λv</span>
      <span>Solve det(A − λI) = 0 for λ first</span>
    </div>
  );
}

export function TypeSheet() {
  return (
    <div className="art-type" aria-hidden="true">
      <b>Rag</b>
      <span>x-height, baseline, descender</span>
    </div>
  );
}

export function GraphPlot() {
  return (
    <svg className="art-plot" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="320" height="180" fill="#f4f7fa" />
      <path d="M0 30h320M0 60h320M0 90h320M0 120h320M0 150h320M40 0v180M80 0v180M120 0v180M160 0v180M200 0v180M240 0v180M280 0v180" stroke="#cfdbe6" />
      <path d="M0 135h320M160 0v180" stroke="#2b3440" strokeWidth="1.5" />
      <path pathLength="1" className="art-arrow" d="M0 132C120 132 130 120 160 90S200 48 320 48" fill="none" stroke="#c8473d" strokeWidth="3" strokeLinecap="round" />
      <text x="172" y="54" fill="#2b3440" fontFamily="var(--font-mono)" fontSize="12">σ(x)</text>
    </svg>
  );
}

// FIFO with three frames: one column per reference, then what each frame holds
const FIFO = [[1, 1], [2, 1, 2], [3, 1, 2, 3], [4, 4, 2, 3], [1, 4, 1, 3], [2, 4, 1, 2], [5, 5, 1, 2]];

export function FrameTable() {
  return (
    <div className="art-frames" aria-hidden="true">
      {FIFO.map(([ref, ...frames], i) => (
        <div key={i}>
          <b>{ref}</b>
          {[0, 1, 2].map(f => <span key={f} className={frames[f] === ref ? 'loaded' : ''}>{frames[f]}</span>)}
        </div>
      ))}
    </div>
  );
}

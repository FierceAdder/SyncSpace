import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { ArrowRight, ArrowUp, Eye, EyeOff, Search, Users, Sun, Moon, PenLine, FileUp, Link, FileText, FileIcon, Play, ThumbsUp, Bookmark, Bell, CalendarDays, HelpCircle } from 'lucide-react';
import api from '../api/api';
import Avatar from '../components/Avatar';
import Count from '../components/Count';
import Highlight from '../components/Highlight';
import JoinCode from '../components/JoinCode';
import Logo from '../components/Logo';
import Message from '../components/Message';
import { ExamPaper, FrameTable, GraphPlot, IndexCard, LectureBoard, TypeSheet } from '../components/StudyArt';
import useReveal from '../hooks/useReveal';
import useTilt from '../hooks/useTilt';
import { prefersReducedMotion } from '../utils/motion';
import './Landing.css';

const COMMENTS = [
  { who: 'Priya', text: 'Question 4 is almost the same as last week\'s lab' },
  { who: 'Marcus', text: 'The worked answer for 2 is on page 6' },
  { who: 'Aiko', text: 'Adding the marking scheme tonight' },
];

// When each step of the discussion lands, in ms: typing, comment, typing, comment…
const BEATS = [1400, 2200, 2800, 3600, 4100, 4800];

// x and y pull each card from its place in the grid towards one messy pile
const PILE = [
  { art: ExamPaper, name: 'Midterm 2025 with solutions', type: 'File', group: 'Past papers', x: '88%', y: '46%', turn: '-9deg' },
  { art: LectureBoard, name: 'Virtual memory, week 6', type: 'Video', group: 'Lectures', x: '-14%', y: '30%', turn: '6deg' },
  { art: IndexCard, name: 'Eigenvectors in one card', type: 'Note', group: 'Revision', x: '-96%', y: '54%', turn: '-4deg' },
  { art: TypeSheet, name: 'Notes on Thinking with Type', type: 'Article', group: 'Typography', x: '104%', y: '-38%', turn: '11deg' },
  { art: FrameTable, name: 'Page replacement, worked', type: 'Link', group: 'Memory', x: '10%', y: '-52%', turn: '-7deg' },
  { art: GraphPlot, name: 'Activation functions', type: 'File', group: 'Machine learning', x: '-82%', y: '-44%', turn: '8deg' },
];

const CHAT = [
  { who: 'Priya', text: 'Why does the arrow skip a frame at 12:40?' },
  { who: 'Marcus', text: 'Frames are handed out in any order' },
  { who: 'Marcus', text: 'The page table remembers which one you got' },
  { who: 'You', text: 'Oh, so that\'s what the 7 is' },
];
const CHAT_BEATS = [500, 1500, 2100, 2900, 3300, 4200, 4900, 5000];
const REPLIES = ['Yes, exactly that', 'Good one, I\'ll add it to the notes', 'Bring that up on Thursday'];

const SEARCHABLE = [
  { type: Link, name: 'Page replacement, worked examples', group: 'Operating Systems' },
  { type: FileText, name: 'One-page summary of eigenvectors', group: 'Linear Algebra' },
  { type: PenLine, name: 'Thinking with Type, page 34 onwards', group: 'Design Reading Club' },
  { type: FileIcon, name: 'Midterm 2025 with solutions', group: 'Operating Systems' },
  { type: Play, name: 'Essence of linear algebra, chapter 3', group: 'Linear Algebra' },
  { type: Link, name: 'Deadlock in four pictures', group: 'Operating Systems' },
];

const MEMBERS = [['Aiko', 'Owner'], ['Priya', 'Joined'], ['Marcus', 'Joined'], ['Tom', 'Joined']];

const FEATURES = [
  { icon: CalendarDays, title: 'Exams', desc: 'A countdown and a shared list of what to revise' },
  { icon: HelpCircle, title: 'Requests', desc: 'Ask for what is missing and someone can fill the gap' },
  { icon: Bell, title: 'Notifications', desc: 'Know when someone replies or shares something new' },
  { icon: PenLine, title: 'Articles', desc: 'Write longer notes in a built-in editor' },
  { icon: FileUp, title: 'File uploads', desc: 'PDFs, documents, images and ZIPs up to 10 MB' },
  { icon: ThumbsUp, title: 'Voting', desc: 'Vote up what helped, vote down what didn\'t' },
  { icon: Bookmark, title: 'Bookmarks', desc: 'Keep the ones you\'ll need again' },
  { icon: Users, title: 'Members only', desc: 'Only people in the group can open its shelf' },
];

function DemoVote({ start }) {
  const [voted, setVoted] = useState(false);
  return (
    <button className="demo-vote" aria-pressed={voted} aria-label="Upvote" onClick={() => setVoted(v => !v)}>
      <ThumbsUp size={16} /> <Count value={start + (voted ? 1 : 0)} />
    </button>
  );
}

// Counts through a list of moments (in ms) once active
function useBeats(moments, active = true) {
  const [beat, setBeat] = useState(() => prefersReducedMotion() ? moments.length : 0);

  useEffect(() => {
    if (!active || prefersReducedMotion()) return;
    const timers = moments.map((ms, i) => setTimeout(() => setBeat(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [moments, active]);

  return beat;
}

function GroupShelf() {
  const beat = useBeats(BEATS);
  const [codeShown, setCodeShown] = useState(false);
  const tilt = useTilt();
  const shown = COMMENTS.slice(0, Math.floor(beat / 2));
  const typing = beat % 2 ? COMMENTS[shown.length] : null;

  return (
    <div ref={tilt} className="shelf" role="group" aria-label="Example of a group's shelf">
      <div className="shelf-head">
        <div>
          <strong>Operating Systems</strong>
          <span>9 members</span>
        </div>
        <button className="shelf-code" onClick={() => setCodeShown(v => !v)} aria-label={codeShown ? 'Hide join code' : 'Show join code'}>
          <JoinCode code="Ab3xZ9" shown={codeShown} /> {codeShown ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      <div className="shelf-items">
        <div className="shelf-item">
          <div className="shelf-thumb"><ExamPaper /></div>
          <div className="shelf-item-body">
            <div>
              <strong>Midterm 2025 with solutions</strong>
              <span>File · Past papers</span>
            </div>
            <DemoVote start={21} />
          </div>
        </div>
        <div className="shelf-item">
          <div className="shelf-thumb"><LectureBoard /></div>
          <div className="shelf-item-body">
            <div>
              <strong>Virtual memory, week 6</strong>
              <span>Video · Lectures</span>
            </div>
            <DemoVote start={12} />
          </div>
        </div>
      </div>
      <div className="shelf-thread">
        {shown.map(c => (
          <div key={c.who} className="shelf-comment">
            <Avatar name={c.who} size={24} />
            <p><strong>{c.who}</strong> {c.text}</p>
          </div>
        ))}
        {typing && (
          <div className="shelf-comment">
            <Avatar name={typing.who} size={24} />
            <span className="typing-dots"><span /><span /><span /></span>
          </div>
        )}
      </div>
    </div>
  );
}

function Pile() {
  return (
    <section className="pile">
      <div className="pile-stage landing-wrap">
        <div className="story-text">
          <Heading>Everyone's study material, sorted into one place</Heading>
          <p>Past papers, recordings, notes and links pile up across chats and drives. Here each one is a card with a type, a category and votes.</p>
        </div>
        <ul>
          {PILE.map(card => (
            <li key={card.name} style={{ '--x': card.x, '--y': card.y, '--turn': card.turn }}>
              <div className="pile-card">
                <div className="pile-art"><card.art /></div>
                <div className="pile-body">
                  <strong>{card.name}</strong>
                  <span>{card.type} · {card.group}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ChatDemo() {
  const [ref, visible] = useReveal(0.5);
  const beat = useBeats(CHAT_BEATS, visible);
  const [extra, setExtra] = useState([]);
  const [replying, setReplying] = useState(false);
  const [input, setInput] = useState('');
  const listRef = useRef(null);
  const timers = useRef([]);

  const scripted = CHAT.slice(0, Math.floor(beat / 2));
  const messages = [...scripted, ...extra];
  const next = beat % 2 ? CHAT[scripted.length] : null;
  const typing = replying ? 'Priya' : next && next.who !== 'You' ? next.who : null;

  useEffect(() => {
    listRef.current.scrollTo({ top: listRef.current.scrollHeight, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [messages.length, typing]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const send = (e) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput('');
    setExtra(list => [...list, { who: 'You', text }]);
    if (replying) return;
    const reply = REPLIES[extra.filter(m => m.who === 'Priya').length % REPLIES.length];
    timers.current = [
      setTimeout(() => setReplying(true), 600),
      setTimeout(() => {
        setReplying(false);
        setExtra(list => [...list, { who: 'Priya', text: reply }]);
      }, 2000),
    ];
  };

  return (
    <div ref={ref} className="chat-demo" role="group" aria-label="Example chat">
      <div className="chat-demo-head">
        <div className="chat-demo-thumb"><LectureBoard /></div>
        <div>
          <strong>Virtual memory, week 6</strong>
          <span>Video · Lectures</span>
        </div>
      </div>
      <div className="chat-demo-list" ref={listRef}>
        {messages.map((m, i) => (
          <Message
            key={i}
            name={m.who}
            mine={m.who === 'You'}
            first={messages[i - 1]?.who !== m.who}
            last={messages[i + 1]?.who !== m.who}
            text={m.text}
          />
        ))}
        {typing && <Message key="typing" name={typing} first={messages.at(-1)?.who !== typing} last />}
      </div>
      <form className="chat-field" onSubmit={send}>
        <input value={input} onChange={e => setInput(e.target.value)} maxLength={120} placeholder="Try sending a message" aria-label="Try sending a message" />
        <button className="chat-send" aria-label="Send message" disabled={!input.trim()}><ArrowUp size={18} /></button>
      </form>
    </div>
  );
}

function LinkDemo() {
  const [ref, visible] = useReveal(0.5);
  return (
    <div ref={ref} className={`link-demo ${visible ? 'visible' : ''}`}>
      <div className="link-demo-field"><Link size={16} /><span>notes.example/virtual-memory</span></div>
      <div className="link-demo-card">
        <div className="link-demo-thumb">{visible && <LectureBoard />}</div>
        <div className="link-demo-body">
          <span>Link · Memory</span>
          <strong>Virtual memory, explained with diagrams</strong>
          <p>How page tables, frames and the TLB fit together</p>
        </div>
      </div>
    </div>
  );
}

function SearchDemo() {
  const [ref, visible] = useReveal(0.4);
  const [query, setQuery] = useState('page');
  const q = query.trim().toLowerCase();
  const matches = SEARCHABLE.filter(r => r.name.toLowerCase().includes(q)).slice(0, 4);

  return (
    <div ref={ref} className="search-demo">
      <label className="search-demo-field">
        <Search size={18} />
        <input value={query} onChange={e => setQuery(e.target.value)} aria-label="Try searching the example resources" placeholder="Try deadlock or linear" />
      </label>
      <div className="search-demo-results">
        {visible && matches.map((r, i) => (
          <div key={r.name} className="search-demo-row" style={{ animationDelay: `${i * 0.05}s` }}>
            <r.type size={16} />
            <span><Highlight text={r.name} query={query} /></span>
            <span className="search-demo-group">{r.group}</span>
          </div>
        ))}
        {visible && matches.length === 0 && <p className="search-demo-none">Nothing in these six matches. Try deadlock.</p>}
      </div>
    </div>
  );
}

function JoinDemo() {
  const [ref, visible] = useReveal(0.5);
  return (
    <div ref={ref} className={`join-demo ${visible ? 'visible' : ''}`}>
      <div className="join-demo-code" role="img" aria-label="Join code Ab3xZ9">
        {[...'Ab3xZ9'].map((c, i) => <span key={i}><i style={{ transitionDelay: `${i * 0.07}s` }}>{c}</i></span>)}
      </div>
      <ul>
        {MEMBERS.map(([name, status], i) => (
          <li key={name} style={{ transitionDelay: `${0.5 + i * 0.12}s` }}>
            <Avatar name={name} size={32} />
            <strong>{name}</strong>
            <span>{status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Headings rise in word by word
function Heading({ children }) {
  const [ref, visible] = useReveal(0.6);
  return (
    <h2 ref={ref} className={`words ${visible ? 'visible' : ''}`}>
      {children.split(' ').map((word, i) => <span key={i}><span style={{ transitionDelay: `${i * 0.04}s` }}>{word}</span> </span>)}
    </h2>
  );
}

function Reveal({ className, children }) {
  const [ref, visible] = useReveal(0.15);
  return <section ref={ref} className={`${className} reveal ${visible ? 'visible' : ''}`}>{children}</section>;
}

export default function Landing() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.getPublicStats().then(setStats).catch(() => {});
  }, []);

  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true });
  }, [isAuthenticated, navigate]);

  return (
    <div className="landing">
      <nav className="landing-nav">
        <div className="landing-wrap">
          <span className="landing-brand"><Logo /> SyncSpace</span>
          <div className="landing-nav-actions">
            <button className="theme-toggle" onClick={toggleTheme} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}>
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="btn-ghost" onClick={() => navigate('/login')}>Log in</button>
            <button className="btn-primary" onClick={() => navigate('/register')}>Get started</button>
          </div>
        </div>
      </nav>

      <header className="hero landing-wrap">
        <div className="hero-text">
          <h1><span className="hero-mark">One shelf</span> for everything your study group shares</h1>
          <p>Drop in links, videos, notes and files. Vote the useful ones up, and talk them through right where they are.</p>
          <div className="hero-cta">
            <button className="btn-primary btn-large" onClick={() => navigate('/register')}>
              Start a group <ArrowRight size={18} />
            </button>
            <button className="btn-secondary btn-large" onClick={() => navigate('/login')}>Log in</button>
          </div>
        </div>
        <GroupShelf />
      </header>

      <Pile />

      <Reveal className="story landing-wrap">
        <div className="story-text">
          <Heading>Ask right where the file is</Heading>
          <p>Every resource has its own live chat, so a question about the week 6 lecture stays with the week 6 lecture. Go on, send something.</p>
        </div>
        <ChatDemo />
      </Reveal>

      <Reveal className="story story-wide landing-wrap">
        <div className="story-text">
          <Heading>Find what someone shared last month</Heading>
          <p>One search covers every group you're in. Go on, change the word.</p>
        </div>
        <SearchDemo />
      </Reveal>

      <Reveal className="story story-flip landing-wrap">
        <div className="story-text">
          <Heading>Six characters and they're in</Heading>
          <p>Create a group and send the join code to your classmates. You can remove members, or replace the code once everyone has arrived.</p>
        </div>
        <JoinDemo />
      </Reveal>

      <Reveal className="story landing-wrap">
        <div className="story-text">
          <Heading>Paste a link, get a proper card</Heading>
          <p>SyncSpace fetches the title, description and thumbnail, so nobody has to open a bare URL to find out what it is. Add a category and it's filed.</p>
        </div>
        <LinkDemo />
      </Reveal>

      <Reveal className="extras landing-wrap">
        <Heading>Also in every group</Heading>
        <ul>
          {FEATURES.map((f, i) => (
            <li key={f.title} style={{ transitionDelay: `${i * 0.04}s` }}>
              <f.icon size={18} />
              <h3><span className="hl">{f.title}</span></h3>
              <p>{f.desc}</p>
            </li>
          ))}
        </ul>
      </Reveal>

      <Reveal className="closing landing-wrap">
        <div>
        <Heading>Start with one link</Heading>
        <p>
          Create a group, send the code, add the first thing worth keeping.
          {stats?.resources > 0 && stats.groups > 0 && ` So far, ${stats.groups.toLocaleString()} ${stats.groups === 1 ? 'group has' : 'groups have'} shared ${stats.resources.toLocaleString()} ${stats.resources === 1 ? 'resource' : 'resources'}.`}
        </p>
        <button className="btn-primary btn-large" onClick={() => navigate('/register')}>
          Start a group <ArrowRight size={18} />
        </button>
        </div>
        <div className="closing-fan"><LectureBoard /><ExamPaper /><IndexCard /></div>
      </Reveal>

      <footer className="landing-footer">
        <div className="landing-wrap">
          <span className="landing-brand"><Logo size={20} /> SyncSpace</span>
          <span>© {new Date().getFullYear()} SyncSpace</span>
        </div>
      </footer>
    </div>
  );
}

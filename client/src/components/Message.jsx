import Avatar from './Avatar';
import './Message.css';

// One chat bubble. first/last mark the ends of a run by the same person;
// without text it is that person typing.
export default function Message({ name, src, mine, first, last, text, children }) {
  return (
    <div className={`msg ${mine ? 'mine' : ''} ${first ? 'first' : ''} ${last ? 'last' : ''}`}>
      {!mine && <span className="msg-avatar">{last && <Avatar name={name} src={src} size={28} />}</span>}
      <div className="msg-body">
        {first && !mine && <span className="msg-name">{name}</span>}
        {text
          ? <p className="msg-bubble">{text}</p>
          : <div className="msg-bubble typing-dots" role="status" aria-label={`${name} is typing`}><span /><span /><span /></div>}
      </div>
      {children}
    </div>
  );
}

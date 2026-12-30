import { Fragment, useState, useRef, useEffect } from 'react';
import { ArrowUp, MessageCircle, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationsContext';
import useResourceChat from '../hooks/useResourceChat';
import { useToast } from '../context/ToastContext';
import Avatar from './Avatar';
import Message from './Message';
import './CommentThread.css';

const clock = (date) => new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

// A time is shown wherever the conversation paused for an hour
const isBreak = (prev, next) => !prev || new Date(next.createdAt) - new Date(prev.createdAt) > 3600000;
const sameAuthor = (a, b) => a?.Author?._id === b?.Author?._id;

function formatBreak(date) {
  const day = new Date(date);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const label = day.toDateString() === new Date().toDateString() ? 'Today'
    : day.toDateString() === yesterday.toDateString() ? 'Yesterday'
    : day.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
  return `${label} ${clock(date)}`;
}

export default function CommentThread({ resourceId }) {
  const { user } = useAuth();
  const toast = useToast();
  const {
    comments,
    loading,
    sendComment,
    deleteComment,
    typingUser,
    emitTyping,
    emitStopTyping,
    isConnected,
  } = useResourceChat(resourceId);

  const { hasUnread, markRead } = useNotifications();
  const unread = hasUnread({ resource: resourceId });
  useEffect(() => {
    if (unread) markRead({ resource: resourceId });
  }, [unread, resourceId, markRead]);

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimerRef = useRef(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [comments, typingUser]);

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    setSending(true);
    try {
      await sendComment(input);
      setInput('');
      emitStopTyping();
    } catch (err) {
      toast.error(err.message);
    }
    setSending(false);
    inputRef.current?.focus();
  };

  const handleDelete = (id) => deleteComment(id).catch(err => toast.error(err.message));

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (val) => {
    setInput(val);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    emitTyping();
    typingTimerRef.current = setTimeout(() => emitStopTyping(), 1500);
  };

  const people = [...new Map(comments.map(c => [c.Author?._id, c.Author])).values()].filter(Boolean);

  return (
    <div className="comment-thread">
      <div className={`comment-thread-status ${isConnected ? 'connected' : 'disconnected'}`}>
        <span className="comment-people" aria-hidden="true">
          {people.slice(0, 5).map(a => <Avatar key={a._id} name={a.UserName} src={a.Avatar_Url} size={22} />)}
        </span>
        <span className="status-dot" />
        {isConnected ? 'Live' : 'Connecting'}
      </div>

      <div className="comment-list" ref={listRef} role="log" aria-label="Messages" tabIndex={0}>
        {loading ? (
          <div className="comment-loading">
            <div className="spinner" />
          </div>
        ) : comments.length === 0 && !typingUser ? (
          <div className="comment-empty">
            <MessageCircle size={28} strokeWidth={1.25} />
            Ask something, or say what helped
          </div>
        ) : (
          comments.map((c, i) => {
            const mine = user?.Username === c.Author?.UserName;
            const newBreak = isBreak(comments[i - 1], c);
            return (
              <Fragment key={c._id}>
                {newBreak && <time className="comment-break" dateTime={c.createdAt}>{formatBreak(c.createdAt)}</time>}
                <Message
                  name={c.Author?.UserName || 'Unknown'}
                  src={c.Author?.Avatar_Url}
                  mine={mine}
                  first={newBreak || !sameAuthor(comments[i - 1], c)}
                  last={!comments[i + 1] || isBreak(c, comments[i + 1]) || !sameAuthor(c, comments[i + 1])}
                  text={c.Content}
                >
                  <span className="comment-tools">
                    <time dateTime={c.createdAt}>{clock(c.createdAt)}</time>
                    {mine && (
                      <button className="comment-delete" onClick={() => handleDelete(c._id)} aria-label="Delete message" title="Delete">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </span>
                </Message>
              </Fragment>
            );
          })
        )}
        {typingUser && <Message name={typingUser} first last />}
      </div>

      <div className="chat-field">
        <textarea
          ref={inputRef}
          rows={1}
          placeholder="Message"
          aria-label="Message"
          value={input}
          onChange={e => handleInput(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={500}
        />
        <button
          className="chat-send"
          aria-label="Send message"
          onClick={handleSend}
          disabled={!input.trim() || sending}
        >
          {sending ? <div className="spinner" style={{ width: 16, height: 16 }} /> : <ArrowUp size={18} />}
        </button>
      </div>
    </div>
  );
}

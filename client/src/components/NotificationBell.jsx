import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useNotifications } from '../context/NotificationsContext';
import useExit from '../hooks/useExit';
import { timeAgo } from '../utils/helpers';
import Avatar from './Avatar';
import './NotificationBell.css';

const name = n => <b>{n.Resource?.Name || 'a resource'}</b>;

const TEXT = {
  comment: n => n.Count > 1 ? <>{n.Count} new messages on {name(n)}</> : <>{n.Actor?.UserName || 'Someone'} wrote on {name(n)}</>,
  exam: n => <>{n.Actor?.UserName || 'Someone'} scheduled <b>{n.Exam?.Title || 'an exam'}</b></>,
  request: n => <>{n.Actor?.UserName || 'Someone'} is looking for <b>{n.Request?.Text || 'something'}</b></>,
  filled: n => <>{n.Actor?.UserName || 'Someone'} found <b>{n.Request?.Text || 'your request'}</b> for you</>,
  resource: n => <>{n.Actor?.UserName || 'Someone'} shared {name(n)}</>,
};

export default function NotificationBell() {
  const { items, unreadCount, markRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  useExit(menuRef, open, 'menu');

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (!wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      wrapRef.current.querySelector('.bell-btn').focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const go = (n) => {
    setOpen(false);
    const where = { comment: `?chat=${n.Resource?._id}`, exam: '?tab=exams' }[n.Type] || '';
    navigate(`/groups/${n.Group._id}${where}`);
  };

  const summary = `${unreadCount} unread ${unreadCount === 1 ? 'notification' : 'notifications'}`;

  return (
    <div className="bell" ref={wrapRef}>
      <button className="bell-btn theme-toggle" aria-label="Notifications" aria-expanded={open} title="Notifications" onClick={() => setOpen(o => !o)}>
        <Bell size={18} />
        {unreadCount > 0 && <span key={unreadCount} className="bell-count" aria-hidden="true">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      <span className="sr-only" role="status">{unreadCount > 0 && summary}</span>

      {open && (
        <div className="bell-menu glass" ref={menuRef}>
          <div className="bell-head">
            <h2>Notifications</h2>
            {unreadCount > 0 && <button onClick={() => markRead({ all: true })}>Mark all as read</button>}
          </div>
          {items.length === 0 ? (
            <p className="bell-empty">Nothing yet. Replies and new resources from your groups show up here.</p>
          ) : (
            <ul>
              {items.filter(n => TEXT[n.Type]).map(n => (
                <li key={n._id}>
                  <button className={`bell-item ${n.Read ? '' : 'unread'}`} onClick={() => go(n)}>
                    <Avatar name={n.Actor?.UserName} src={n.Actor?.Avatar_Url} size={32} />
                    <span>
                      <span className="bell-text">{TEXT[n.Type](n)}</span>
                      <span className="bell-meta">{n.Group.Group_Name}, {timeAgo(n.updatedAt)}</span>
                    </span>
                    {!n.Read && <i className="unread-dot" role="img" aria-label="Unread" />}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

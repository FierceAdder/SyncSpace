import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import Avatar from './Avatar';
import Modal from './Modal';
import './RequestSlots.css';

// Gaps at the front of the shelf, one for each thing someone is looking for
export default function RequestSlots({ requests, canRemove, onFill, onRemove }) {
  return requests.map((r, i) => (
    <div key={r._id} className="request-slot" style={{ animationDelay: `${Math.min(i, 8) * 0.05}s` }}>
      {canRemove(r) && (
        <button className="request-remove" onClick={() => onRemove(r)} aria-label={`Remove request: ${r.Text}`} title="Remove request"><X size={16} /></button>
      )}
      <p className="request-who">
        <Avatar name={r.Asked_By?.UserName} src={r.Asked_By?.Avatar_Url} size={22} />
        {r.Asked_By?.UserName || 'Someone'} is looking for
      </p>
      <h4>{r.Text}</h4>
      <button className="btn-secondary" onClick={() => onFill(r)}><Plus size={16} /> I have this</button>
    </div>
  ));
}

// onAsk resolves to true once the request is posted
export function AskModal({ isOpen, onClose, onAsk }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSending(true);
    if (await onAsk(text)) setText('');
    setSending(false);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ask the group">
      <form className="ask-form" onSubmit={submit}>
        <label htmlFor="ask-text">What are you looking for? <span>{text.length}/120</span></label>
        <input id="ask-text" className="input-field" placeholder="The 2024 midterm paper" maxLength={120} value={text} onChange={e => setText(e.target.value)} required autoFocus />
        <button className="btn-primary" disabled={sending || !text.trim()}>Ask</button>
      </form>
    </Modal>
  );
}

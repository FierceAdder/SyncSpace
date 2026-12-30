import { useState } from 'react';
import { Check, Search } from 'lucide-react';
import { today } from '../utils/dates';
import Modal from './Modal';

const MAX_ITEMS = 50;

// exam is null for a new one. onSave resolves to true once it is stored.
function Fields({ exam, resources, onSave }) {
  const [title, setTitle] = useState(exam?.Title || '');
  const [date, setDate] = useState(exam?.Date || '');
  const [chosen, setChosen] = useState(() => exam?.items.map(i => i.resource._id) || []);
  const [find, setFind] = useState('');
  const [saving, setSaving] = useState(false);

  const toggle = (id) => setChosen(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const shown = resources.filter(r => (r.Name || '').toLowerCase().includes(find.trim().toLowerCase()));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    if (!(await onSave({ Title: title, Date: date, items: chosen }))) setSaving(false);
  };

  return (
    <form className="exam-form" onSubmit={submit}>
      <div className="exam-form-row">
        <div>
          <label htmlFor="exam-title">Name</label>
          <input id="exam-title" className="input-field" placeholder="Midterm" maxLength={80} value={title} onChange={e => setTitle(e.target.value)} required autoFocus />
        </div>
        <div>
          <label htmlFor="exam-date">Date</label>
          {/* An old exam keeps its date; a new one has to be ahead */}
          <input id="exam-date" className="input-field" type="date" min={exam ? undefined : today()} value={date} onChange={e => setDate(e.target.value)} required />
        </div>
      </div>

      <fieldset>
        <legend>What to revise <span>{chosen.length} of {resources.length} picked</span></legend>
        {resources.length > 8 && (
          <div className="exam-find">
            <Search size={14} />
            <input className="input-field" placeholder="Find a resource" aria-label="Find a resource" value={find} onChange={e => setFind(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }} />
          </div>
        )}
        {resources.length === 0 ? (
          <p>Nothing on the shelf yet. You can set the date now and add resources later.</p>
        ) : (
          <div className="exam-pick">
            {shown.map(r => (
              <label key={r._id}>
                <input type="checkbox" checked={chosen.includes(r._id)} disabled={!chosen.includes(r._id) && chosen.length >= MAX_ITEMS} onChange={() => toggle(r._id)} />
                <i className="exam-box"><Check size={12} strokeWidth={3} /></i>
                <span>{r.Name || r.Original_title || 'Untitled'}</span>
              </label>
            ))}
            {shown.length === 0 && <p>Nothing matches</p>}
          </div>
        )}
      </fieldset>

      <button className="btn-primary" style={{ width: '100%' }} disabled={saving}>{exam ? 'Save changes' : 'Schedule exam'}</button>
    </form>
  );
}

export default function ExamForm({ isOpen, onClose, exam, ...rest }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={exam ? 'Edit exam' : 'Schedule an exam'}>
      <Fields exam={exam} {...rest} />
    </Modal>
  );
}

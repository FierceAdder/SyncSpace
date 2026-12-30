import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, CalendarDays, Check, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../api/api';
import { useSocket } from '../context/SocketContext';
import { useToast } from '../context/ToastContext';
import { countdown, daysUntil, formatDay } from '../utils/dates';
import ConfirmDialog from './ConfirmDialog';
import Count from './Count';
import ExamForm from './ExamForm';
import './ExamsTab.css';

function Checklist({ exam, onTick, onOpen, celebrate }) {
  const done = exam.items.filter(i => i.doneByMe).length;
  const total = exam.items.length;
  if (!total) return <p className="exam-none">Nothing picked to revise yet</p>;

  return (
    <>
      <div className="exam-progress">
        <div className="exam-bar" role="progressbar" aria-label="Your revision" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <span style={{ transform: `scaleX(${done / total})` }} />
        </div>
        <p role="status">
          {done === total
            ? <span className="exam-all-done">That's everything. Good luck.</span>
            : <>You have done <Count value={done} /> of {total}</>}
        </p>
        {celebrate && <span className="exam-burst" aria-hidden="true">{[...Array(12)].map((_, i) => <i key={i} style={{ '--i': i }} />)}</span>}
      </div>
      <ul className="exam-items">
        {exam.items.map(({ resource, doneCount, doneByMe }) => (
          <li key={resource._id}>
            <label>
              <input type="checkbox" checked={doneByMe} onChange={() => onTick(exam, resource._id, !doneByMe)} />
              <i className="exam-box"><Check size={12} strokeWidth={3} /></i>
              <span className={`hl ${doneByMe ? 'active' : ''}`}>{resource.Name || 'Untitled'}</span>
            </label>
            <span className="exam-count"><Count value={doneCount} /> of {exam.memberCount} done</span>
            <button className="exam-open" onClick={() => onOpen(resource._id)} aria-label={`Open ${resource.Name || 'resource'}`} title="Open">
              <ArrowUpRight size={16} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function ExamsTab({ groupId, isOwner, resources, onOpen }) {
  const [exams, setExams] = useState(null);
  const [form, setForm] = useState(null); // { exam } while open; exam is null for a new one
  const [deleting, setDeleting] = useState(null);
  const [finished, setFinished] = useState(null); // the exam whose last item was just ticked
  const { socket } = useSocket();
  const toast = useToast();
  const { error } = toast;

  const load = useCallback(async () => {
    try {
      setExams((await api.getExams(groupId)).exams);
    } catch (err) {
      setExams(prev => prev || []);
      error(err.message || 'Could not load exams');
    }
  }, [groupId, error]);

  useEffect(() => { load(); }, [load]);

  // A new exam announces itself as a notification
  useEffect(() => {
    if (!socket) return;
    socket.on('notification', load);
    return () => socket.off('notification', load);
  }, [socket, load]);

  const setDone = (examId, resourceId, done) => setExams(prev => prev.map(e => e._id !== examId ? e : {
    ...e,
    items: e.items.map(i => i.resource._id !== resourceId || i.doneByMe === done ? i : { ...i, doneByMe: done, doneCount: i.doneCount + (done ? 1 : -1) }),
  }));

  const handleTick = async (exam, resourceId, done) => {
    setDone(exam._id, resourceId, done);
    const last = done && exam.items.every(i => i.doneByMe || i.resource._id === resourceId);
    setFinished(last ? exam._id : null);
    try {
      await api.tickExamItem(exam._id, resourceId, done);
    } catch (err) {
      setDone(exam._id, resourceId, !done);
      setFinished(null);
      error(err.message || 'Could not save that');
    }
  };

  const handleSave = async (details) => {
    try {
      if (form.exam) await api.updateExam(form.exam._id, details);
      else await api.createExam(groupId, details);
      toast.success(form.exam ? 'Exam updated' : 'Exam scheduled');
      setForm(null);
      load();
      return true;
    } catch (err) {
      error(err.message || 'Could not save the exam');
      return false;
    }
  };

  const handleDelete = async (exam) => {
    try {
      await api.deleteExam(exam._id);
      load();
    } catch (err) {
      error(err.message || 'Could not delete the exam');
    }
  };

  if (!exams) return <div className="loading-center"><div className="spinner spinner-lg" /></div>;

  const dated = exams.map(e => ({ ...e, days: daysUntil(e.Date) }));
  const [next, ...later] = dated.filter(e => e.days >= 0).sort((a, b) => a.days - b.days);
  const past = dated.filter(e => e.days < 0).sort((a, b) => b.days - a.days);

  const tools = (exam) => isOwner && (
    <div className="exam-tools">
      <button onClick={() => setForm({ exam })} aria-label={`Edit ${exam.Title}`} title="Edit"><Pencil size={16} /></button>
      <button onClick={() => setDeleting(exam)} aria-label={`Delete ${exam.Title}`} title="Delete"><Trash2 size={16} /></button>
    </div>
  );
  const checklist = (exam) => <Checklist exam={exam} onTick={handleTick} onOpen={onOpen} celebrate={finished === exam._id} />;
  const folded = (exam) => (
    <details key={exam._id} className="exam-folded glass">
      <summary>
        <span><b>{exam.Title}</b> {formatDay(exam.Date)}</span>
        <span>{countdown(exam.days)}</span>
        <ChevronDown size={16} />
      </summary>
      <div>{tools(exam)}{checklist(exam)}</div>
    </details>
  );

  return (
    <div className="exams">
      {next ? (
        <section className="exam-next glass">
          <div className="exam-when">
            <p className="exam-countdown">{countdown(next.days)}</p>
            <h2>{next.Title}</h2>
            <p>{formatDay(next.Date)}</p>
            {tools(next)}
          </div>
          <div className="exam-what">{checklist(next)}</div>
        </section>
      ) : (
        <div className="empty-state glass">
          <CalendarDays size={48} strokeWidth={1} />
          <h3>No exam coming up</h3>
          <p>{isOwner ? 'Set the date and pick what matters. Everyone can tick things off as they revise.' : 'When the group owner sets a date, the countdown and what to revise show up here.'}</p>
          {isOwner && <button className="btn-primary" onClick={() => setForm({ exam: null })}><Plus size={16} /> Schedule exam</button>}
        </div>
      )}

      {later.map(folded)}
      {next && isOwner && <button className="btn-secondary exam-add" onClick={() => setForm({ exam: null })}><Plus size={16} /> Schedule another</button>}

      {past.length > 0 && (
        <details className="exam-past">
          <summary>Past exams <span>{past.length}</span><ChevronDown size={16} /></summary>
          <div>{past.map(folded)}</div>
        </details>
      )}

      <ExamForm isOpen={!!form} onClose={() => setForm(null)} exam={form?.exam} resources={resources} onSave={handleSave} />
      <ConfirmDialog
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => handleDelete(deleting)}
        title="Delete exam"
        message={`This removes ${deleting?.Title} and everyone's progress on it. The resources stay on the shelf.`}
        confirmText="Delete exam"
        danger
      />
    </div>
  );
}

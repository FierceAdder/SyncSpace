import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FolderOpen, ChevronRight } from 'lucide-react';
import api from '../api/api';
import Avatar from './Avatar';
import Modal from './Modal';
import './StatsDetailModal.css';

export default function StatsDetailModal({ isOpen, onClose, statType }) {
  const [groupsJoined, setGroupsJoined] = useState([]);
  const [groupsOwned, setGroupsOwned] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    api.getGroupsDetail()
      .then(data => {
        setGroupsJoined(data.groups_joined || []);
        setGroupsOwned(data.groups_owned || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isOpen]);

  const isOwned = statType === 'owned';
  const groups = isOwned ? groupsOwned : groupsJoined;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isOwned ? 'Groups you own' : 'Groups you\'re in'} size="sm">
      {loading ? (
        <div className="stats-modal-empty"><div className="spinner" /></div>
      ) : groups.length === 0 ? (
        <div className="stats-modal-empty">
          <FolderOpen size={32} strokeWidth={1.2} />
          <p>No groups yet</p>
        </div>
      ) : (
        <div className="stats-modal-list">
          {groups.map((g, i) => (
            <button
              key={g._id}
              className="stats-modal-item"
              onClick={() => { navigate(`/groups/${g._id}`); onClose(); }}
              style={{ animationDelay: `${Math.min(i, 8) * 0.04}s` }}
            >
              <Avatar name={g.name} size={32} />
              <span className="stats-modal-item-name">{g.name}</span>
              <ChevronRight size={16} className="stats-modal-chevron" />
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}

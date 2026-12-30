import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, ChevronRight } from 'lucide-react';
import api from '../api/api';
import ResourceCard from '../components/ResourceCard';
import StatsDetailModal from '../components/StatsDetailModal';
import ArticleViewer from '../components/ArticleViewer';
import { countdown, daysUntil, today } from '../utils/dates';
import '../components/ExamsTab.css';
import { useToast } from '../context/ToastContext';
import './Dashboard.css';

export default function Dashboard() {
  const toast = useToast();
  const [resources, setResources] = useState([]);
  const [profile, setProfile] = useState(null);
  const [exam, setExam] = useState(null);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [statsModal, setStatsModal] = useState(null); // 'joined' | 'owned' | null
  const [viewingArticle, setViewingArticle] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [resData, profData] = await Promise.all([
          api.getRecentResources(),
          api.getProfile()
        ]);
        setResources(resData.resources || []);
        setProfile(profData.Profile);
      } catch (err) {
        console.error(err);
      }
      setLoading(false);
    };
    fetchData();
    api.getNextExam(today()).then(data => setExam(data.exam)).catch(err => console.error(err));
  }, []);

  const handleVote = async (resourceId, type) => {
    try {
      if (type === 'up') await api.upvoteResource(resourceId);
      else await api.downvoteResource(resourceId);
      const data = await api.getRecentResources();
      setResources(data.resources || []);
    } catch {
      toast.error('Vote failed');
    }
  };

  const handleDownload = async (resourceId) => {
    try {
      const data = await api.getPresignedDownloadUrl(resourceId);
      window.open(data.downloadUrl, '_blank');
    } catch {
      toast.error('Download failed');
    }
  };

  if (loading) {
    return <div className="loading-center"><div className="spinner spinner-lg" /></div>;
  }

  const groupCount = profile?.Groups_Part_Of || 0;
  const stats = [
    { label: 'Groups joined', value: groupCount, onClick: () => setStatsModal('joined') },
    { label: 'Groups owned', value: profile?.Groups_Owned || 0, onClick: () => setStatsModal('owned') },
    { label: 'Resources shared', value: profile?.Resources_Count || 0 },
    { label: 'Upvotes received', value: profile?.Total_Upvotes || 0 },
  ];

  return (
    <div className="dashboard">
      <div className="animate-fade-in-up">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">
          {groupCount === 0 ? 'Join or create a group to get started' : `The latest from your ${groupCount === 1 ? 'group' : `${groupCount} groups`}`}
        </p>
      </div>

      {exam && (
        <button className="next-exam glass" onClick={() => navigate(`/groups/${exam.group.id}?tab=exams`)}>
          <b>{countdown(daysUntil(exam.Date))}</b>
          <span>{exam.Title}<small>{exam.group.name}</small></span>
          {exam.items.length > 0 && <small>You have done {exam.items.filter(i => i.doneByMe).length} of {exam.items.length}</small>}
          <ChevronRight size={16} />
        </button>
      )}

      <div className="stats-grid">
        {stats.map((s, i) => {
          const Tag = s.onClick ? 'button' : 'div';
          return (
            <Tag key={s.label} className="stat-card glass" onClick={s.onClick} style={{ animationDelay: `${0.05 + i * 0.04}s` }}>
              <span className="stat-label">
                {s.label}
                {s.onClick && <ChevronRight size={16} />}
              </span>
              <span className="stat-value">{s.value}</span>
            </Tag>
          );
        })}
      </div>

      <div className="animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
        <h2 className="section-title">Recent resources</h2>
        {resources.length === 0 ? (
          <div className="empty-state glass">
            <FileText size={48} strokeWidth={1} />
            <h3>No recent resources</h3>
            <p>Join a group and start share something to see it here.</p>
          </div>
        ) : (
          <div className="resources-grid">
            {resources.map((r, i) => (
              <ResourceCard
                key={r._id}
                resource={r}
                onVote={handleVote}
                showGroup
                onViewArticle={(res) => setViewingArticle(res)}
                onDownload={handleDownload}
                style={{ animationDelay: `${Math.min(i, 8) * 0.05}s` }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Interactive Stats Modal */}
      <StatsDetailModal
        isOpen={!!statsModal}
        onClose={() => setStatsModal(null)}
        statType={statsModal === 'owned' ? 'owned' : 'joined'}
      />

      {/* Article Viewer */}
      <ArticleViewer
        resource={viewingArticle}
        isOpen={!!viewingArticle}
        onClose={() => setViewingArticle(null)}
        onVote={handleVote}
      />
    </div>
  );
}

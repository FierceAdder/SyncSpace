import { useState, useEffect } from 'react';
import { useToast } from '../context/ToastContext';
import api from '../api/api';
import ResourceCard from '../components/ResourceCard';
import ArticleViewer from '../components/ArticleViewer';
import { useBookmarks } from '../context/BookmarksContext';
import { Bookmark } from 'lucide-react';
import './Dashboard.css';

export default function Bookmarks() {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewingArticle, setViewingArticle] = useState(null);
  const { isBookmarked, ready } = useBookmarks();
  const toast = useToast();
  const saved = resources.filter(r => isBookmarked(r._id)); // removing one takes it off the page at once

  useEffect(() => {
    if (ready) fetchBookmarkedResources();
  }, [ready]);

  const fetchBookmarkedResources = async () => {
    try {
      setResources((await api.getBookmarks()).resources);
    } catch {
      toast.error('Failed to load bookmarks');
    }
    setLoading(false);
  };

  const handleVote = async (resourceId, type) => {
    try {
      if (type === 'up') await api.upvoteResource(resourceId);
      else await api.downvoteResource(resourceId);
      fetchBookmarkedResources();
    } catch {
      toast.error('Vote failed');
    }
  };

  const handleDownload = async (resourceId) => {
    try {
      window.open((await api.getPresignedDownloadUrl(resourceId)).downloadUrl, '_blank');
    } catch {
      toast.error('Download failed');
    }
  };

  return (
    <div className="dashboard">
      <div className="dashboard-header animate-fade-in-up">
        <div>
          <h1 className="page-title">Bookmarks</h1>
          <p className="page-subtitle">Your saved resources</p>
        </div>
      </div>

      <div className="dashboard-section animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
        {loading ? (
          <div className="loading-center"><div className="spinner spinner-lg" /></div>
        ) : saved.length === 0 ? (
          <div className="empty-state glass">
            <Bookmark size={48} strokeWidth={1} />
            <h3>No bookmarks yet</h3>
            <p>Tap the bookmark on any resource to keep it here.</p>
          </div>
        ) : (
          <div className="resources-grid">
            {saved.map((r, i) => (
              <ResourceCard
                key={r._id}
                resource={r}
                onVote={handleVote}
                canDelete={false}
                showGroup={true}
                onViewArticle={setViewingArticle}
                onDownload={handleDownload}
                style={{ animationDelay: `${Math.min(i, 8) * 0.05}s` }}
              />
            ))}
          </div>
        )}
      </div>

      <ArticleViewer
        resource={viewingArticle}
        isOpen={!!viewingArticle}
        onClose={() => setViewingArticle(null)}
        onVote={handleVote}
      />
    </div>
  );
}

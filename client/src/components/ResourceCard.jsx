import { useState } from 'react';
import { Link, FileText, Play, ExternalLink, ThumbsUp, ThumbsDown, Bookmark, Trash2, Pencil, AlertTriangle, X, FileIcon, PenLine, Download, MessageCircle } from 'lucide-react';
import { useBookmarks } from '../context/BookmarksContext';
import { useNotifications } from '../context/NotificationsContext';
import Avatar from './Avatar';
import Count from './Count';
import Highlight from './Highlight';
import { articleText, openLink, safeUrl } from '../utils/sanitize';
import './ResourceCard.css';

function DeleteConfirmInline({ onConfirm, onCancel }) {
  return (
    <div className="delete-confirm-inline">
      <AlertTriangle size={13} />
      <span>Delete this resource?</span>
      <button className="delete-confirm-yes" onClick={onConfirm}>Yes</button>
      <button className="delete-confirm-no" aria-label="Keep it" onClick={onCancel}><X size={12} /></button>
    </div>
  );
}

function formatFileSize(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export default function ResourceCard({ resource, onVote, onDelete, canDelete, onEdit, showGroup = false, style, onViewArticle, onViewChat, onDownload, query, settling }) {
  const { isBookmarked, toggleBookmark } = useBookmarks();
  const unreadChat = useNotifications().hasUnread({ resource: resource._id });
  const bookmarked = isBookmarked(resource._id);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleBookmark = (e) => {
    e.stopPropagation();
    toggleBookmark(resource._id);
  };

  const handleVote = (type, e) => {
    e?.stopPropagation();
    onVote?.(resource._id, type);
  };

  const handleDeleteClick = (e) => { e.stopPropagation(); setConfirmDelete(true); };
  const handleDeleteConfirm = (e) => { e?.stopPropagation(); setConfirmDelete(false); onDelete?.(resource._id); };
  const handleDeleteCancel = (e) => { e?.stopPropagation(); setConfirmDelete(false); };

  const handleCardClick = () => {
    const type = resource.Resource_Type?.toLowerCase();
    if (type === 'article' && onViewArticle) {
      onViewArticle(resource);
    } else if ((type === 'link' || type === 'video') && resource.Content) {
      openLink(resource.Content);
    }
  };

  const typeIcon = () => {
    switch (resource.Resource_Type?.toLowerCase()) {
      case 'link': return <Link size={14} />;
      case 'video': return <Play size={14} />;
      case 'article': return <PenLine size={14} />;
      case 'file': return <FileIcon size={14} />;
      default: return <FileText size={14} />;
    }
  };

  const isArticle = resource.Resource_Type?.toLowerCase() === 'article';
  const isFile = resource.Resource_Type?.toLowerCase() === 'file';
  const upvoteCount = resource.Upvotes?.length || 0;
  const downvoteCount = resource.Downvotes?.length || 0;
  const readTime = isArticle ? Math.max(1, Math.ceil(
    (resource.Article_Body || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&#?\w+;/g, ' ').split(/\s+/).filter(Boolean).length / 200
  )) : null;

  return (
    <div
      id={`resource-${resource._id}`}
      className={`resource-card glass ${isArticle ? 'resource-card-clickable' : ''} ${settling ? 'settling' : ''}`}
      style={style}
      onClick={handleCardClick}
    >
      {resource.Thumbnail_url && (
        <div className="resource-thumbnail">
          <img src={resource.Thumbnail_url} alt="" onError={(e) => { e.target.style.display = 'none'; }} />
        </div>
      )}
      <div className="resource-body">
        <div className="resource-meta">
          <span className="badge resource-type">{typeIcon()} {resource.Resource_Type}</span>
          {resource.Category && <span className="badge">{resource.Category}</span>}
          {showGroup && resource.Group_Posted_In?.Group_Name && (
            <span className="badge">{resource.Group_Posted_In.Group_Name}</span>
          )}
          {isFile && resource.File_Size && (
            <span className="badge">{formatFileSize(resource.File_Size)}</span>
          )}
        </div>
        <h4 className="resource-name"><Highlight text={resource.Name || resource.Original_title || 'Untitled'} query={query} /></h4>
        {resource.Description && (
          <p className="resource-description">{resource.Description}</p>
        )}
        {resource.Original_title && resource.Name && resource.Original_title !== resource.Name && (
          <p className="resource-og-title">{resource.Original_title}</p>
        )}

        {/* Article preview snippet */}
        {isArticle && resource.Article_Body && (
          <p className="resource-article-snippet">
            {articleText(resource.Article_Body).slice(0, 120)}...
            <span className="resource-read-cta">Read · {readTime} min</span>
          </p>
        )}

        {/* File download */}
        {isFile && (
          <button className="resource-download-btn" onClick={(e) => { e.stopPropagation(); onDownload?.(resource._id); }}>
            <Download size={13} /> Download {resource.File_Name || 'file'}
          </button>
        )}

        {resource.Content && !isArticle && !isFile && (
          <div className="resource-content">
            {(resource.Resource_Type?.toLowerCase() === 'link' || resource.Resource_Type?.toLowerCase() === 'video') ? (
              <a href={safeUrl(resource.Content) || undefined} target="_blank" rel="noopener noreferrer" className="resource-link" onClick={e => e.stopPropagation()}>
                <ExternalLink size={12} />
                Open {resource.Resource_Type?.toLowerCase() === 'video' ? 'video' : 'link'}
              </a>
            ) : (
              <p className="resource-text">{resource.Content}</p>
            )}
          </div>
        )}
        <div className="resource-footer">
          <div className="resource-poster">
            <Avatar name={resource.Posted_By?.UserName} src={resource.Posted_By?.Avatar_Url} size={22} />
            <span>{resource.Posted_By?.UserName || 'Unknown'}</span>
          </div>
          <div className="resource-actions">
            {confirmDelete ? (
              <DeleteConfirmInline onConfirm={handleDeleteConfirm} onCancel={handleDeleteCancel} />
            ) : (
              <>
                <button className="vote-btn vote-up" onClick={(e) => handleVote('up', e)} title="Upvote">
                  <ThumbsUp size={14} />
                  <Count value={upvoteCount} />
                </button>
                <button className="vote-btn vote-down" onClick={(e) => handleVote('down', e)} title="Downvote">
                  <ThumbsDown size={14} />
                  <Count value={downvoteCount} />
                </button>
                <button className={`bookmark-btn ${bookmarked ? 'bookmarked' : ''}`} onClick={handleBookmark} title="Bookmark" aria-pressed={bookmarked}>
                  <Bookmark size={14} />
                </button>
                {onViewChat && (
                  <button className="chat-btn" onClick={(e) => { e.stopPropagation(); onViewChat(resource); }} title="Chat" aria-label={unreadChat ? 'Chat, unread messages' : 'Chat'}>
                    <span className="unread-host"><MessageCircle size={14} />{unreadChat && <i className="unread-dot" role="img" aria-label="Unread" />}</span>
                  </button>
                )}
                {onEdit && (
                  <button className="chat-btn" onClick={(e) => { e.stopPropagation(); onEdit(resource); }} title="Edit">
                    <Pencil size={14} />
                  </button>
                )}
                {canDelete && (
                  <button className="delete-btn" onClick={handleDeleteClick} title="Delete">
                    <Trash2 size={14} />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

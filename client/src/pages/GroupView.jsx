import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { useNotifications } from '../context/NotificationsContext';
import { useAuth } from '../context/AuthContext';
import api from '../api/api';
import ResourceCard from '../components/ResourceCard';
import MemberCard from '../components/MemberCard';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import ArticleEditor from '../components/ArticleEditor';
import ArticleViewer from '../components/ArticleViewer';
import FileUploadZone from '../components/FileUploadZone';
import JoinCode from '../components/JoinCode';
import RequestSlots, { AskModal } from '../components/RequestSlots';
import ShelfFilters from '../components/ShelfFilters';
import { arrangeShelf, EVERYTHING } from '../utils/shelf';
import CommentThread from '../components/CommentThread';
import { Copy, Crown, Users, RefreshCw, Trash2, LogOut, Plus, Link, Play, FileText, Check, Pencil, Save, X, PenLine, FileIcon, MessageCircle, Eye, EyeOff } from 'lucide-react';
import ExamsTab from '../components/ExamsTab';
import { openLink } from '../utils/sanitize';
import { copyToClipboard } from '../utils/helpers';
import './GroupView.css';

export default function GroupView() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, loading: authLoading } = useAuth();
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const [group, setGroup] = useState(null);
  const [resources, setResources] = useState([]);
  const [members, setMembers] = useState([]);
  // The open tab and chat live in the address, so notifications can link to them
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'resources';
  const setActiveTab = (tab) => setSearchParams(tab === 'resources' ? {} : { tab }, { replace: true });
  const [loading, setLoading] = useState(true);
  const [requests, setRequests] = useState([]);
  const [asking, setAsking] = useState(false);
  const [filling, setFilling] = useState(null); // the request being answered
  const [settledId, setSettledId] = useState(null); // the resource that just filled one
  const [filters, setFilters] = useState(EVERYTHING);
  const [showAddResource, setShowAddResource] = useState(false);
  const [editing, setEditing] = useState(null); // the resource being edited
  const [saving, setSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [showRegenConfirm, setShowRegenConfirm] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [codeCopied, setCodeCopied] = useState(false);
  // Holds the code itself, so another group or a new code starts hidden
  const [shownCode, setShownCode] = useState(null);
  const codeShown = !!group && shownCode === group.Join_Code;

  // Inline group info editing
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  // Add resource form
  const [resType, setResType] = useState('link');
  const [resName, setResName] = useState('');
  const [resContent, setResContent] = useState('');
  const [resDescription, setResDescription] = useState('');
  const [resCategory, setResCategory] = useState('');

  // Article editor
  const [articleBody, setArticleBody] = useState('');

  // File upload
  const [fileData, setFileData] = useState(null);

  // Article viewer
  const [viewingArticle, setViewingArticle] = useState(null);

  const chatResource = resources.find(r => r._id === searchParams.get('chat'));

  // Seeing the group counts as reading its news, and brings new resources onto the shelf
  const { newInGroup, markRead } = useNotifications();
  const news = newInGroup(groupId);
  useEffect(() => {
    if (!news) return;
    fetchResources();
    markRead({ group: groupId });
  }, [news, groupId, markRead]);

  // Gate fetches on auth being fully resolved — prevents "token required" on direct URL load
  useEffect(() => {
    if (authLoading) return;
    setFilters(EVERYTHING);
    fetchGroup();
    fetchResources();
  }, [groupId, authLoading]);

  const fetchGroup = async () => {
    try {
      const data = await api.getGroup(groupId);
      if (isMounted.current) setGroup(data.group);
    } catch (err) {
      if (!isMounted.current) return;
      // Only redirect on auth errors — not transient failures
      if (err.status === 401 || err.status === 403) {
        navigate('/dashboard');
      } else {
        toast.error(err.message || 'Failed to load group');
        navigate('/dashboard');
      }
    }
    if (isMounted.current) setLoading(false);
  };

  const fetchResources = async () => {
    try {
      const [shelf, open] = await Promise.all([api.getGroupResources(groupId), api.getRequests(groupId)]);
      setResources(shelf.resources || []);
      setRequests(open.requests);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAsk = async (text) => {
    try {
      await api.createRequest(groupId, text);
      setAsking(false);
      toast.success('Your group has been asked');
      fetchResources();
      return true;
    } catch (err) {
      toast.error(err.message || 'Could not post your request');
      return false;
    }
  };

  const handleRemoveRequest = async (r) => {
    try {
      await api.deleteRequest(r._id);
      setRequests(prev => prev.filter(x => x._id !== r._id));
    } catch (err) {
      toast.error(err.message || 'Could not remove the request');
    }
  };

  const startFilling = (r) => {
    setResName(r.Text);
    setFilling(r);
    setShowAddResource(true);
  };

  const fetchMembers = async () => {
    try {
      const data = await api.getMembers(groupId);
      setMembers(data.members || []);
    } catch (err) {
      toast.error(err.message);
    }
  };

  useEffect(() => {
    if (activeTab === 'members') fetchMembers();
  }, [activeTab, groupId]);

  const handleCopyCode = async () => {
    await copyToClipboard(group.Join_Code);
    setCodeCopied(true);
    toast.success('Join code copied');
    setTimeout(() => setCodeCopied(false), 2000);
  };

  const handleRegenerateCode = async () => {
    try {
      const data = await api.regenerateCode(groupId);
      setGroup(prev => ({ ...prev, Join_Code: data.Join_Code }));
      toast.success('New join code ready');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDeleteGroup = async () => {
    try {
      await api.deleteGroup(groupId);
      toast.success('Group deleted');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleLeaveGroup = async () => {
    try {
      await api.leaveGroup(groupId);
      toast.success('Left group');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRemoveMember = async (memberId) => {
    try {
      await api.removeMember(groupId, memberId);
      toast.success('Member removed');
      setMemberToRemove(null);
      fetchMembers();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleVote = async (resourceId, type) => {
    try {
      if (type === 'up') await api.upvoteResource(resourceId);
      else await api.downvoteResource(resourceId);
      // Fetch fresh resources and sync the article viewer if it's open for this resource
      const data = await api.getGroupResources(groupId);
      const fresh = data.resources || [];
      setResources(fresh);
      // Fix #5: keep viewingArticle in sync so vote counts update live in the modal
      setViewingArticle(prev =>
        prev && prev._id === resourceId
          ? fresh.find(r => r._id === resourceId) || prev
          : prev
      );
    } catch (err) {
      toast.error('Vote failed');
    }
  };

  const handleDeleteResource = async (resourceId) => {
    try {
      await api.deleteResource(resourceId);
      toast.success('Resource deleted');
      fetchResources();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleUpdateGroup = async () => {
    if (!editName.trim()) return;
    setEditLoading(true);
    try {
      const data = await api.updateGroup(groupId, {
        Group_Name: editName.trim(),
        Description: editDesc.trim(),
      });
      setGroup(prev => ({
        ...prev,
        Group_Name: data.group.Group_Name,
        Description: data.group.Description,
      }));
      toast.success('Group updated');
      setIsEditingInfo(false);
    } catch (err) {
      toast.error(err.message);
    }
    setEditLoading(false);
  };

  const handleDownload = async (resourceId) => {
    try {
      const data = await api.getPresignedDownloadUrl(resourceId);
      window.open(data.downloadUrl, '_blank');
    } catch (err) {
      toast.error('Download failed');
    }
  };

  const openResource = (id) => {
    const r = resources.find(x => x._id === id);
    const type = r?.Resource_Type?.toLowerCase();
    if (type === 'article') return setViewingArticle(r);
    if (type === 'file') return handleDownload(id);
    if ((type === 'link' || type === 'video') && r.Content) return openLink(r.Content);
    // A note is read on its card
    setFilters(EVERYTHING);
    setActiveTab('resources');
    setTimeout(() => document.getElementById(`resource-${id}`)?.scrollIntoView({ block: 'center' }), 50);
  };

  const resetResourceForm = () => {
    setResName('');
    setResContent('');
    setResDescription('');
    setResCategory('');
    setArticleBody('');
    setFileData(null);
    setResType('link');
  };

  const startEditing = (r) => {
    setResType(r.Resource_Type?.toLowerCase());
    setResName(r.Name || '');
    setResContent(r.Content || '');
    setResDescription(r.Description || '');
    setResCategory(r.Category || '');
    setArticleBody(r.Article_Body || '');
    setEditing(r);
  };

  const closeResourceForm = () => {
    setShowAddResource(false);
    // An unfinished new resource is kept for next time; an edit is not
    if (editing || filling) {
      setEditing(null);
      setFilling(null);
      resetResourceForm();
    }
  };

  // Stays open until saved, so a failed save loses nothing
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateResource(editing._id, {
        Name: resName, Description: resDescription, Category: resCategory, Content: resContent, Article_Body: articleBody,
      });
      toast.success('Changes saved');
      closeResourceForm();
      fetchResources();
    } catch (err) {
      toast.error(err.message || 'Could not save your changes');
    }
    setSaving(false);
  };

  const handleAddResource = async (e) => {
    e.preventDefault();

    const body = {
      groupToPost: groupId,
      Resource_Type: resType,
      Name: resName,
      Content: resContent,
      Description: resDescription,
      Category: resCategory,
    };

    if (resType === 'article') {
      body.Article_Body = articleBody;
      body.Content = '';
    }

    if (resType === 'file' && fileData) {
      body.File_Key = fileData.File_Key;
      body.File_Name = fileData.File_Name;
      body.File_Size = fileData.File_Size;
      body.Content = '';
    }

    // Fix #8: close modal immediately — don't make the user wait
    if (filling) body.requestId = filling._id;
    setShowAddResource(false);
    setFilling(null);
    resetResourceForm();
    toast.info('Adding resource…');

    try {
      const added = await api.addResource(body);
      if (added.filled) setSettledId(added.id);
      toast.success(added.filled ? 'Request filled'
        : body.requestId ? 'Someone answered first. Yours is on the shelf too' : 'Resource added');
      fetchResources();
    } catch (err) {
      toast.error(err.message || 'Failed to add resource');
    }
  };

  if (loading) {
    return <div className="loading-center"><div className="spinner spinner-lg" /></div>;
  }

  if (!group) return null;

  const canFilter = resources.length >= 5;
  const shelf = canFilter ? arrangeShelf(resources, filters) : resources;

  const filtered = canFilter && (filters.type || filters.category);

  const tabs = ['resources', 'exams', 'members', ...(group.isOwner ? ['settings'] : [])];

  return (
    <div className="group-view">
      {/* Group Header */}
      <div className="group-header glass animate-fade-in-up">
        <div className="group-header-info">
          <h1 className="group-title">{group.Group_Name}</h1>
          {group.Description && (
            <p className="group-description">{group.Description}</p>
          )}
          <div className="group-meta-row">
            <span className="group-meta-item">
              <Users size={16} /> {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
            </span>
            <span className="group-meta-item">
              <Crown size={16} /> {group.isOwner ? 'You own this group' : `Owned by ${group.Owner?.UserName}`}
            </span>
          </div>
        </div>
        <div className="group-header-actions">
          <div className="join-code glass">
            <span className="join-code-label">Join code</span>
            <JoinCode code={group.Join_Code} shown={codeShown} />
            <button className="join-code-btn" onClick={() => setShownCode(codeShown ? null : group.Join_Code)} aria-label={codeShown ? 'Hide join code' : 'Show join code'} title={codeShown ? 'Hide' : 'Show'}>
              {codeShown ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            <button className="join-code-btn" onClick={handleCopyCode} aria-label="Copy join code" title="Copy">
              <span className={`copy-icon ${codeCopied ? 'copied' : ''}`}><Copy size={16} /><Check size={16} /></span>
            </button>
          </div>
          {!group.isOwner && (
            <button className="btn-secondary btn-leave-group" onClick={() => setShowLeaveConfirm(true)}>
              <LogOut size={16} /> Leave
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="group-tabs animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
        {tabs.map(tab => (
          <button
            key={tab}
            className={`group-tab ${activeTab === tab ? 'active' : ''}`}
            aria-pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
          >
            <span className="hl">{tab.charAt(0).toUpperCase() + tab.slice(1)}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div key={activeTab} className="group-tab-content animate-fade-in-up">
        {activeTab === 'resources' && (
          <>
            {resources.length === 0 && requests.length === 0 ? (
              <div className="empty-state glass">
                <FileText size={48} strokeWidth={1} />
                <h3>No resources yet</h3>
                <p>Share the first link, video, note or file with this group.</p>
                <button className="btn-primary" onClick={() => setShowAddResource(true)}>
                  <Plus size={16} /> Add resource
                </button>
                <button className="btn-secondary" onClick={() => setAsking(true)}>Ask for something</button>
              </div>
            ) : (
              <>
              <div className="shelf-tools">
                {canFilter && <ShelfFilters resources={resources} value={filters} onChange={setFilters} />}
                <button className="btn-secondary" onClick={() => setAsking(true)}>Ask for something</button>
              </div>
              {filtered && shelf.length === 0 && (
                <div className="empty-state glass">
                  <h3>Nothing matches</h3>
                  <button className="btn-secondary" onClick={() => setFilters(EVERYTHING)}>Clear filters</button>
                </div>
              )}
              <div className="resources-grid">
                {!filtered && (
                  <RequestSlots
                    requests={requests}
                    canRemove={r => group.isOwner || (!!user?._id && r.Asked_By?._id === user._id)}
                    onFill={startFilling}
                    onRemove={handleRemoveRequest}
                  />
                )}
                {shelf.map((r, i) => (
                  <ResourceCard
                    key={r._id}
                    resource={r}
                    onVote={handleVote}
                    onDelete={handleDeleteResource}
                    canDelete={!!(user?._id && user._id === r.Posted_By?._id?.toString() || group?.isOwner)}
                    settling={r._id === settledId}
                    onEdit={user?._id && user._id === r.Posted_By?._id ? startEditing : undefined}
                    onViewArticle={(res) => setViewingArticle(res)}
                    onViewChat={(res) => setSearchParams({ chat: res._id })}
                    onDownload={handleDownload}
                    style={{ animationDelay: `${Math.min(i, 8) * 0.05}s` }}
                  />
                ))}
              </div>
              </>
            )}
          </>
        )}

        {activeTab === 'exams' && (
          <ExamsTab key={groupId} groupId={groupId} isOwner={group.isOwner} resources={resources} onOpen={openResource} />
        )}

        {activeTab === 'members' && (
          <div className="members-list">
            {members.map((m, i) => (
              <MemberCard
                key={m._id}
                member={m}
                isGroupOwner={group.isOwner}
                onRemove={() => setMemberToRemove(m)}
                style={{ animationDelay: `${Math.min(i, 8) * 0.05}s` }}
              />
            ))}
          </div>
        )}

        {activeTab === 'settings' && group.isOwner && (
          <div className="group-settings">
            {/* Group Info card */}
            <div className="settings-card glass">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-sm)' }}>
                <h3>Group info</h3>
                {!isEditingInfo ? (
                  <button
                    className="btn-ghost"
                    style={{ padding: '4px 10px', fontSize: '0.8rem', gap: '4px' }}
                    onClick={() => { setEditName(group.Group_Name); setEditDesc(group.Description || ''); setIsEditingInfo(true); }}
                  >
                    <Pencil size={13} /> Edit
                  </button>
                ) : (
                  <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
                    <button
                      className="btn-primary"
                      style={{ padding: '4px 14px', fontSize: '0.8rem' }}
                      onClick={handleUpdateGroup}
                      disabled={editLoading || !editName.trim()}
                    >
                      {editLoading ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <><Save size={13} /> Save</>}
                    </button>
                    <button
                      className="btn-ghost"
                      style={{ padding: '4px 8px' }}
                      onClick={() => setIsEditingInfo(false)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>

              {!isEditingInfo ? (
                <>
                  <p style={{ fontSize: '0.9rem', fontWeight: 600, color: 'var(--color-text-primary)', marginBottom: 4 }}>{group.Group_Name}</p>
                  <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                    {group.Description || <span style={{ opacity: 0.5 }}>No description yet</span>}
                  </p>
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-md)', marginTop: 'var(--space-sm)' }}>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 6 }}>Group name</label>
                    <input
                      className="input-field"
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      placeholder="Group name"
                      autoFocus
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--color-text-secondary)', display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span>Description <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span></span>
                      <span style={{ opacity: 0.5 }}>{editDesc.length}/100</span>
                    </label>
                    <input
                      className="input-field"
                      value={editDesc}
                      onChange={e => setEditDesc(e.target.value.slice(0, 100))}
                      placeholder="What is this group about?"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Join Code card */}
            <div className="settings-card glass">
              <h3>Join code</h3>
              <p>Share this code with others to let them join your group.</p>
              <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-md)' }}>
                <button className="btn-secondary" onClick={() => setShowRegenConfirm(true)}>
                  <RefreshCw size={16} /> Regenerate code
                </button>
              </div>
            </div>

            {/* Delete this group */}
            <div className="settings-card glass" style={{ borderColor: 'var(--color-error-subtle)' }}>
              <h3 style={{ color: 'var(--color-error)' }}>Delete this group</h3>
              <p>Deleting this group will permanently remove all resources and members.</p>
              <button className="btn-danger" onClick={() => setShowDeleteConfirm(true)} style={{ marginTop: 'var(--space-md)' }}>
                <Trash2 size={16} /> Delete group
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Floating Add resource Button */}
      <button className="fab" onClick={() => setShowAddResource(true)} title="Add resource">
        <Plus size={24} />
      </button>

      {/* Add resource Modal */}
      <Modal isOpen={showAddResource || !!editing} onClose={closeResourceForm} title={editing ? 'Edit resource' : filling ? 'I have this' : 'Add a resource'} size={resType === 'article' ? 'lg' : 'md'}>
        <form onSubmit={editing ? handleSaveEdit : handleAddResource} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-lg)' }}>
          {filling && <p className="fill-note">{filling.Asked_By?.UserName || 'Someone'} is looking for <b>{filling.Text}</b></p>}
          {!editing && <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '8px', display: 'block' }}>Type</label>
            <div className="type-selector">
              {[
                { value: 'link', icon: Link, label: 'Link' },
                { value: 'video', icon: Play, label: 'Video' },
                { value: 'note', icon: FileText, label: 'Note' },
                { value: 'article', icon: PenLine, label: 'Article' },
                { value: 'file', icon: FileIcon, label: 'File' },
              ].map(t => (
                <button
                  key={t.value}
                  type="button"
                  className={`type-option ${resType === t.value ? 'active' : ''}`}
                  onClick={() => setResType(t.value)}
                >
                  <t.icon size={16} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>}
          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'block' }}>Name</label>
            <input className="input-field" placeholder="Resource name" value={resName} onChange={e => setResName(e.target.value)} required />
          </div>
          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
              <span>Description <span style={{ fontWeight: 400, opacity: 0.6 }}>(optional)</span></span>
              <span style={{ opacity: 0.5 }}>{resDescription.length}/100</span>
            </label>
            <input
              className="input-field"
              placeholder="Brief summary of this resource"
              value={resDescription}
              onChange={e => setResDescription(e.target.value.slice(0, 100))}
            />
          </div>

          {/* Content field — varies by type */}
          {resType === 'article' ? (
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'block' }}>
                Article
              </label>
              <ArticleEditor value={articleBody} onChange={setArticleBody} />
            </div>
          ) : resType === 'file' ? !editing && (
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'block' }}>
                File
              </label>
              <FileUploadZone
                groupId={groupId}
                onUploadComplete={(data) => setFileData(data)}
                onError={(msg) => toast.error(msg)}
              />
            </div>
          ) : resType === 'note' ? (
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'block' }}>Content</label>
              <textarea className="input-field" placeholder="Write your note…" value={resContent} onChange={e => setResContent(e.target.value)} rows={4} style={{ resize: 'vertical' }} required />
            </div>
          ) : (
            <div>
              <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'block' }}>URL</label>
              <input className="input-field" placeholder="https://" value={resContent} onChange={e => setResContent(e.target.value)} required />
            </div>
          )}

          <div>
            <label style={{ fontSize: '0.85rem', fontWeight: 500, color: 'var(--color-text-secondary)', marginBottom: '6px', display: 'block' }}>Category</label>
            <input className="input-field" placeholder="Lecture notes, tutorials" value={resCategory} onChange={e => setResCategory(e.target.value)} />
          </div>
          <button className="btn-primary" style={{ width: '100%' }} disabled={saving}>
            {editing ? <><Save size={16} /> Save changes</> : <><Plus size={16} /> Add resource</>}
          </button>
        </form>
      </Modal>

      <AskModal isOpen={asking} onClose={() => setAsking(false)} onAsk={handleAsk} />

      {/* Article Viewer */}
      <ArticleViewer
        resource={viewingArticle}
        isOpen={!!viewingArticle}
        onClose={() => setViewingArticle(null)}
        onVote={handleVote}
      />

      {/* Chat Modal */}
      <Modal isOpen={!!chatResource} onClose={() => setSearchParams({}, { replace: true })} title={chatResource?.Name || 'Chat'} size="md">
        {chatResource && <CommentThread key={chatResource._id} resourceId={chatResource._id} />}
      </Modal>

      {/* Confirm Dialogs */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteGroup}
        title="Delete group"
        message="This will permanently delete the group and all its resources. This action cannot be undone."
        confirmText="Delete group"
        danger
      />
      <ConfirmDialog
        isOpen={showLeaveConfirm}
        onClose={() => setShowLeaveConfirm(false)}
        onConfirm={handleLeaveGroup}
        title="Leave group"
        message="You'll lose access to all resources in this group. You can rejoin using the join code."
        confirmText="Leave group"
        danger
      />
      <ConfirmDialog
        isOpen={showRegenConfirm}
        onClose={() => setShowRegenConfirm(false)}
        onConfirm={handleRegenerateCode}
        title="Regenerate join code"
        message="This will invalidate the current join code. Anyone who has the old code will no longer be able to use it to join."
        confirmText="Regenerate"
        danger
      />
      <ConfirmDialog
        isOpen={!!memberToRemove}
        onClose={() => setMemberToRemove(null)}
        onConfirm={() => handleRemoveMember(memberToRemove?._id)}
        title="Remove member"
        message={`Are you sure you want to remove ${memberToRemove?.UserName} from the group?`}
        confirmText="Remove"
        danger
      />
    </div>
  );
}

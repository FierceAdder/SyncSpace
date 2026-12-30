import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../api/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const OLD_KEY = 'syncspace_bookmarks'; // where bookmarks lived before they had an account

const BookmarksContext = createContext(null);

async function importOld() {
  let ids;
  try { ids = JSON.parse(localStorage.getItem(OLD_KEY)); } catch { /* unreadable, nothing to bring over */ }
  if (Array.isArray(ids) && ids.length) await api.importBookmarks(ids);
  localStorage.removeItem(OLD_KEY);
}

const withId = (ids, id, saved) => {
  const next = new Set(ids);
  if (saved) next.add(id); else next.delete(id);
  return next;
};

export function BookmarksProvider({ children }) {
  const { token } = useAuth();
  const { error } = useToast();
  const [ids, setIds] = useState(null); // null until loaded

  useEffect(() => {
    if (!token) return;
    let current = true;
    importOld()
      .catch(err => console.error('Bookmark import failed, will retry next time:', err))
      .then(api.getBookmarks)
      .then(data => current && setIds(new Set(data.ids)))
      .catch(() => current && setIds(new Set()));
    return () => { current = false; setIds(null); };
  }, [token]);

  const toggleBookmark = useCallback(async (id) => {
    const saved = !ids?.has(id);
    setIds(prev => withId(prev, id, saved));
    try {
      await api.setBookmark(id, saved);
    } catch {
      setIds(prev => withId(prev, id, !saved));
      error(saved ? 'Could not save the bookmark' : 'Could not remove the bookmark');
    }
  }, [ids, error]);

  const isBookmarked = useCallback((id) => !!ids?.has(id), [ids]);

  return (
    <BookmarksContext.Provider value={{ isBookmarked, toggleBookmark, ready: ids !== null }}>
      {children}
    </BookmarksContext.Provider>
  );
}

export const useBookmarks = () => useContext(BookmarksContext);

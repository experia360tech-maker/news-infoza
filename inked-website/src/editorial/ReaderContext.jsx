import { useRef, useState } from 'react';
import { mainApiClient } from '../lib/axios';
import { storyKey } from './news';

import { ReaderContext } from './reader';

function readStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem('inked-' + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function ReaderProvider({ children, theme = 'light', toggleTheme }) {
  const [user, setUser] = useState(() => readStorage('reader', null));
  const [guest, setGuest] = useState(() => readStorage('bookmarks', []));
  const [reads, setReads] = useState(() => readStorage('reads', {}));
  const pending = useRef(false);

  function updateReader(update) {
    setUser(current => {
      const next = typeof update === 'function' ? update(current) : update;
      localStorage.setItem('inked-reader', JSON.stringify(next));
      return next;
    });
  }

  const bookmarks = user
    ? (Array.isArray(user.savedArticles) ? user.savedArticles : [])
    : (Array.isArray(guest) ? guest : []);

  async function toggleBookmark(article) {
    if (pending.current) throw new Error('A bookmark update is already in progress.');
    if (!user) {
      setGuest(current => {
        const key = storyKey(article);
        const next = current.some(item => storyKey(item) === key)
          ? current.filter(item => storyKey(item) !== key)
          : [article, ...current];
        localStorage.setItem('inked-bookmarks', JSON.stringify(next));
        return next;
      });
      return;
    }
    pending.current = true;
    try {
      const { data } = await mainApiClient.post('/api/user/bookmarks', { userId: user.id, article });
      if (!data.success) throw new Error(data.error);
      updateReader(current => current?.id === user.id ? { ...current, savedArticles: data.savedArticles } : current);
    } finally {
      pending.current = false;
    }
  }

  function recordRead(key) {
    setReads(current => {
      const next = { ...current, [key]: (current[key] || 0) + 1 };
      localStorage.setItem('inked-reads', JSON.stringify(next));
      return next;
    });
  }

  return <ReaderContext.Provider value={{ user, updateReader, bookmarks, toggleBookmark, reads, recordRead, theme, toggleTheme }}>
    {children}
  </ReaderContext.Provider>;
}

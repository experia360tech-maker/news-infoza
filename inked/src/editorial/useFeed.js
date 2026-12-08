import { useCallback, useEffect, useRef, useState } from 'react';
import { safeFetch } from '../config/api';
import { articleKey } from './news';

export function useFeed(section) {
  const request = useRef(null);
  const [state, setState] = useState({ stories: [], page: 0, more: false, loading: true, error: false });

  const load = useCallback(async (page = 1) => {
    if (!section) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setState(current => ({ ...current, loading: true, error: false }));
    const trending = section === 'trending';
    const justIn = section === 'just-in';
    const pageSize = section === 'latest' ? 60 : section === 'search' ? 80 : 30;
    const category = ['home', 'latest', 'trending', 'search'].includes(section) ? '' : section;
    const path = trending ? '/api/trending?limit=24' : justIn ? '/api/feed?limit=12' :
      '/api/feed?withImages=true&limit=' + pageSize + '&page=' + page +
      (category ? '&category=' + encodeURIComponent(category) : '');

    try {
      const response = await safeFetch(path, { signal: controller.signal, timeoutMs: 45000 });
      const result = await response.json();
      if (!response.ok || !result.success || !Array.isArray(result.data)) {
        throw new Error('Could not load stories.');
      }
      if (controller.signal.aborted) return;
      setState(current => {
        const stories = new Map((page === 1 ? [] : current.stories).map(article => [articleKey(article), article]));
        for (const article of result.data) stories.set(articleKey(article), article);
        return { stories: [...stories.values()], page, loading: false, error: false,
          more: !trending && !justIn && result.data.length === pageSize };
      });
    } catch {
      if (!controller.signal.aborted) setState(current => ({ ...current, loading: false, error: true }));
    }
  }, [section]);

  useEffect(() => {
    load();
    return () => request.current?.abort();
  }, [load]);

  return { ...state, refresh: load, loadMore: () => load(state.page + 1) };
}

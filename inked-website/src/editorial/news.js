import { useEffect, useState } from 'react';
import { mainApiClient } from '../lib/axios';

export const categories = [
  ['world', 'World'], ['technology', 'Technology'], ['business', 'Business'],
  ['space', 'Space'], ['sports', 'Sports'], ['entertainment', 'Entertainment'],
  ['health', 'Health'], ['lifestyle', 'Lifestyle'],
];

const sourceGroups = [
  ['the guardian', 'ke', 'the new york times', 'worldnews', 'bbc', 'bbc news - middle east', 'latimes', 'the hindu'],
  ['hacker news', 'techcrunch', 'arstechnica', 'digitaltrends', 'polygon'],
  ['americanbankingnews', 'business line', 'cnbc', 'seeking alpha', 'actionforex', 'mainstreet', 'reuters'],
  ['spacenews', 'nasa', 'esa', 'nasaspaceflight', 'spaceflight now', 'european spaceflight', 'spacepolicyonline.com', 'space scout'],
  ['sporting news', 'dk pittsburgh sports news', 'the independent - sports', 'yahoo sports', 'complete sports nigeria', 'essentially sports'],
  ['dailymail', 'metro', 'mail', 'entertainment'],
  ['news-medical', 'medical xpress', 'health matters'],
  ['lifestyle'],
];

export function categoryLabel(article) {
  const index = sourceGroups.findIndex(group => group.includes(article.source?.toLowerCase()));
  return article.category || categories[index]?.[1] || article.source || 'News';
}

export function categoryId(article) {
  const raw = String(article.category || '').trim().toLowerCase();
  const byCat = categories.find(([id, label]) => id === raw || label.toLowerCase() === raw);
  if (byCat) return byCat[0];
  const index = sourceGroups.findIndex(group => group.includes(article.source?.toLowerCase()));
  return categories[index]?.[0] || null;
}

export const storyKey = article => article.link || article.headline;

export function storyImages(article) {
  const candidates = [article.image_link, ...(Array.isArray(article.image_links) ? article.image_links : [])];
  for (const content of [article.description, article.detailed_description]) {
    if (!/<img\b/i.test(content || '')) continue;
    const template = document.createElement('template');
    template.innerHTML = content;
    for (const img of template.content.querySelectorAll('img')) {
      candidates.push(img.getAttribute('data-src'), img.getAttribute('src'));
    }
  }
  const images = new Set();
  for (const candidate of candidates) {
    if (typeof candidate !== 'string' || !candidate.trim()) continue;
    try {
      const url = new URL(candidate, article.link || window.location.href);
      if (['http:', 'https:'].includes(url.protocol)) images.add(url.href);
    } catch {
      // Skip malformed image URLs.
    }
  }
  return [...images];
}
export const storyPath = article => {
  const title = encodeURIComponent(article.headline);
  return '/article/' + title + (article._id ? '?id=' + encodeURIComponent(article._id) : '');
};

export const plainText = value => {
  const doc = new DOMParser().parseFromString(String(value || '').replace(/<\/(?:p|div|h[1-6]|li)>|<br\s*\/?>/gi, '\n\n'), 'text/html');
  doc.querySelectorAll('script, style').forEach(node => node.remove());
  return doc.body.textContent.trim();
};

export function storyExcerpt(article) {
  for (const source of [article.summary, article.description, article.detailed_description]) {
    const excerpt = plainText(source).split(/\n+/)
      .find(line => line.trim() && !/^(join (?:the )?conversation|share your thoughts in the comments|subscribe to (?:our|the) newsletter)/i.test(line.trim()));
    if (excerpt) return excerpt.trim();
  }
  return '';
}

export const readMinutes = article => Math.max(1, Math.ceil(
  plainText(article.detailed_description || article.summary || article.description).split(/\s+/).length / 200
));

export const storyMatches = (article, query) => [
  article.headline, article.description, article.source, article.author, categoryLabel(article),
].some(value => String(value || '').toLowerCase().includes(query.trim().toLowerCase()));

const CACHE_TTL_MS = 90_000;
const feedCache = new Map();
const inflight = new Map();

export function getCachedNews(path) {
  if (!path) return null;
  const entry = feedCache.get(path);
  return entry ? entry : null;
}

export async function newsData(path, config = {}) {
  const forceFresh = Boolean(config.force);
  const cached = !forceFresh ? feedCache.get(path) : null;
  if (cached && Date.now() - cached.time < CACHE_TTL_MS) {
    return cached.data;
  }

  let promise = inflight.get(path);
  if (!promise) {
    promise = mainApiClient
      .get('/api/' + path, { timeout: 25000 })
      .then(({ data }) => {
        if (!data?.success || !Array.isArray(data.data)) throw new Error('Could not load stories.');
        feedCache.set(path, { data: data.data, time: Date.now() });
        return data.data;
      })
      .finally(() => {
        inflight.delete(path);
      });
    inflight.set(path, promise);
  }

  const signal = config.signal;
  if (!signal) return promise;

  if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      val => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      err => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

export function useNews(path) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState(() => {
    const cached = getCachedNews(path);
    return cached ? { path, version: 0, stories: cached.data, loading: false, error: false } : null;
  });

  useEffect(() => {
    if (!path) return;
    const cached = version === 0 ? getCachedNews(path) : null;
    const isFresh = cached && Date.now() - cached.time < CACHE_TTL_MS;
    if (cached) {
      setState({ path, version, stories: cached.data, loading: false, error: false });
      if (isFresh) return;
    }

    const request = new AbortController();
    newsData(path, { signal: request.signal, force: version > 0 })
      .then(stories => {
        if (!request.signal.aborted) {
          setState({ path, version, stories, loading: false, error: false });
        }
      })
      .catch(() => {
        if (!request.signal.aborted && !cached) {
          setState({ path, version, stories: [], loading: false, error: true });
        }
      });
    return () => request.abort();
  }, [path, version]);

  if (!path) return { stories: [], loading: false, error: false, retry: () => {} };
  const active = state?.path === path && state.version === version ? state : null;
  const cached = !active ? getCachedNews(path) : null;
  const result = active || (cached
    ? { stories: cached.data, loading: false, error: false }
    : { stories: [], loading: true, error: false });

  return { ...result, retry: () => setVersion(value => value + 1) };
}

import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { categories } from '../editorial/news';

const defaultDescription = 'Visual news and short summaries from publishers around the world.';
const routeNames = {
  latest: 'Latest News', trending: 'Trending News', search: 'Search', article: 'Article',
  writers: 'For Writers', 'how-it-works': 'How It Works', blog: 'Blog', about: 'About',
  contact: 'Contact', profile: 'Profile', bookmarks: 'Bookmarks', login: 'Sign In',
  register: 'Create Account', admin: 'Admin', terms: 'Terms', privacy: 'Privacy',
  'content-policy': 'Editorial Policy', takedown: 'Takedown Requests', politics: 'Politics',
};

export function setPageMetadata(title, description, image, type = 'website') {
  const fullTitle = title ? title + ' | Infroza' : 'Infroza | Visual News';
  const summary = description || defaultDescription;
  document.title = fullTitle;
  document.querySelector('meta[name="description"]').content = summary;
  const properties = { title: fullTitle, description: summary, url: window.location.href,
    type, image };
  for (const [name, value] of Object.entries(properties)) {
    let tag = document.head.querySelector(`meta[property="og:${name}"]`);
    if (!value) {
      tag?.remove();
      continue;
    }
    if (!tag) {
      tag = document.createElement('meta');
      tag.setAttribute('property', 'og:' + name);
      document.head.append(tag);
    }
    tag.content = value;
  }
}

export default function PageMetadata() {
  const { pathname, search } = useLocation();
  useLayoutEffect(() => {
    const [, section, detail] = pathname.split('/');
    const page = ['category', 'legal'].includes(section) ? detail : section;
    const title = routeNames[page] || categories.find(([key]) => page === key)?.[1];
    setPageMetadata(title || (!section && new URLSearchParams(search).has('q') ? 'Search' : ''));
  }, [pathname, search]);
  return null;
}

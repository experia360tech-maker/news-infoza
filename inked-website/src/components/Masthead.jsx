import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Bookmark, Menu, Search, User, X } from 'lucide-react';
import { categories, storyKey, storyMatches, useNews } from '../editorial/news';
import { useReader } from '../editorial/reader';
import { StoryLink } from './StoryCard';

export function Wordmark() {
  return <span className="wordmark"><span className="wordmark-mark" aria-hidden="true" />Inked<span className="wordmark-news">News</span></span>;
}

export default function Masthead() {
  const [params] = useSearchParams();
  const query = params.get('q') || '';
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user } = useReader();
  const [input, setInput] = useState(query);
  const [focused, setFocused] = useState(false);
  const [menu, setMenu] = useState(false);
  const { stories } = useNews(focused ? 'feed?limit=60' : null);

  useEffect(() => {
    setInput(query);
    setFocused(false);
    setMenu(false);
  }, [query, pathname]);

  const suggestions = input.trim() ? stories.filter(article => storyMatches(article, input)).slice(0, 5) : [];
  const editionDate = new Intl.DateTimeFormat('en', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  }).format(new Date());

  function search(event) {
    event.preventDefault();
    setFocused(false);
    navigate(input.trim() ? '/search?q=' + encodeURIComponent(input.trim()) : '/search');
  }

  return <>
    <a href="#main-content" className="skip-link">Skip to content</a>
    <header className="editorial-nav">
      <div className="edition-width masthead-top">
        <Link to="/" aria-label="Inked News home"><Wordmark /></Link>
        <time>{editionDate}</time>
        <a href="#newsletter" className="masthead-briefing">The Briefing <ArrowUpRight size={14} /></a>
      </div>
      <div className="edition-width nav-inner">
        <button type="button" className="icon-button menu-toggle" onClick={() => setMenu(!menu)}
          aria-expanded={menu} aria-controls="primary-navigation" aria-label={menu ? 'Close menu' : 'Open menu'}>
          {menu ? <X size={22} /> : <Menu size={22} />}
        </button>
        <nav id="primary-navigation" className={'nav-links' + (menu ? ' nav-open' : '')} aria-label="Main navigation">
          <NavLink end to="/">Home</NavLink>
          <NavLink to="/latest">Latest</NavLink>
          <NavLink to="/trending">Trending</NavLink>
          {categories.map(([id, label]) => <NavLink key={id} to={'/category/' + id}>{label}</NavLink>)}
        </nav>
        <div className="nav-tools">
          <form className="nav-search" role="search" onSubmit={search}
            onFocus={() => setFocused(true)} onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
            }} onKeyDown={event => {
              if (event.key === 'Escape') setFocused(false);
            }}>
            <input aria-label="Search stories" type="search" value={input} placeholder="Search"
              onChange={event => { setInput(event.target.value); setFocused(true); }} />
            <button className="icon-button" aria-label="Search" type="submit"><Search size={17} /></button>
            {focused && suggestions.length > 0 && <ul className="search-suggestions">
              {suggestions.map(article => <li key={storyKey(article)}>
                <StoryLink article={article}>{article.headline}</StoryLink>
              </li>)}
            </ul>}
          </form>
          <Link to="/bookmarks" className="icon-button" aria-label="Bookmarks" title="Bookmarks"><Bookmark size={18} /></Link>
          <Link to={user ? '/profile' : '/login'} className="icon-button" aria-label={user ? 'Profile' : 'Sign in'}
            title={user ? 'Profile' : 'Sign in'}><User size={18} /></Link>
        </div>
      </div>
    </header>
  </>;
}

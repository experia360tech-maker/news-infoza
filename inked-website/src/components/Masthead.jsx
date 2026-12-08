import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, Menu, Moon, Search, Sun, User, X } from 'lucide-react';
import { categoryLabel, storyKey, storyMatches, useNews } from '../editorial/news';
import { useReader } from '../editorial/reader';
import { StoryImage, StoryLink } from './StoryCard';
import JustInTicker from './JustInTicker';

const navItems = [
  ['/', 'Home', true],
  ['/latest', 'Latest'],
  ['/trending', 'Trending'],
  ['/category/technology', 'Technology'],
  ['/category/business', 'Business'],
  ['/category/sports', 'Sports'],
  ['/category/entertainment', 'Entertainment'],
  ['/category/world', 'World'],
  ['/category/space', 'Space'],
  ['/category/health', 'Health'],
  ['/category/lifestyle', 'Lifestyle'],
];

export function Wordmark() {
  return (
    <span className="wordmark">
      <span className="wordmark-mark" aria-hidden="true" />
      <span className="wordmark-name">Infroza</span>
    </span>
  );
}

export default function Masthead() {
  const [params] = useSearchParams();
  const query = params.get('q') || '';
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const reader = useReader();
  const user = reader?.user;
  const bookmarks = reader?.bookmarks || [];

  const [input, setInput] = useState(query);
  const [searchOpen, setSearchOpen] = useState(Boolean(query));
  const [focused, setFocused] = useState(false);
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const searchInputRef = useRef(null);
  const { stories } = useNews(focused ? 'feed?limit=60' : null);

  useEffect(() => {
    setInput(query);
    setFocused(false);
    setMenu(false);
    if (query) setSearchOpen(true);
  }, [query, pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const suggestions = input.trim()
    ? stories.filter(article => storyMatches(article, input)).slice(0, 5)
    : [];

  function openSearch() {
    setSearchOpen(true);
    setFocused(true);
    searchInputRef.current?.focus();
  }

  function submitSearch(event) {
    event.preventDefault();
    if (!input.trim()) {
      openSearch();
      return;
    }
    setFocused(false);
    navigate('/search?q=' + encodeURIComponent(input.trim()));
  }

  return (
    <>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <header className={'editorial-nav' + (scrolled ? ' is-scrolled' : '') + (menu ? ' menu-open' : '')}>
        <div className="edition-width nav-inner">
          <div className="nav-left">
            <button
              type="button"
              className="icon-button menu-toggle"
              onClick={() => setMenu(!menu)}
              aria-expanded={menu}
              aria-controls="primary-navigation"
              aria-label={menu ? 'Close menu' : 'Open menu'}
            >
              {menu ? <X size={20} /> : <Menu size={20} />}
            </button>
            <Link to="/" className="masthead-brand" aria-label="Infroza home">
              <Wordmark />
            </Link>
          </div>

          <nav
            id="primary-navigation"
            className={'nav-links' + (menu ? ' nav-open' : '')}
            aria-label="Main navigation"
          >
            <div className="mobile-nav-heading">
              <Link to="/" aria-label="Infroza home" onClick={() => setMenu(false)}><Wordmark /></Link>
              <button type="button" className="icon-button" onClick={() => setMenu(false)} aria-label="Close menu">
                <X size={20} />
              </button>
            </div>
            <p className="mobile-nav-caption">Explore the latest stories</p>
            {navItems.map(([to, label, end]) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMenu(false)}
                className={({ isActive }) => 'nav-link-item' + (isActive ? ' active' : '')}
              >
                {({ isActive }) => (
                  <>
                    <span>{label}</span>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-underline"
                        className="nav-underline"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="nav-tools">
            <div
              className="nav-search-wrap"
              onBlur={event => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setFocused(false);
                  if (!input.trim()) setSearchOpen(false);
                }
              }}
              onKeyDown={event => {
                if (event.key === 'Escape') {
                  setFocused(false);
                  setSearchOpen(false);
                }
              }}
            >
              <AnimatePresence initial={false} mode="wait">
                {searchOpen ? (
                  <motion.form
                    key="search-form"
                    className="nav-search"
                    role="search"
                    onSubmit={submitSearch}
                    initial={{ opacity: 0, width: 40 }}
                    animate={{ opacity: 1, width: 'auto' }}
                    exit={{ opacity: 0, width: 40 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <input
                      ref={searchInputRef}
                      autoFocus
                      aria-label="Search stories"
                      type="search"
                      value={input}
                      placeholder="Search stories…"
                      onFocus={() => setFocused(true)}
                      onChange={event => {
                        setInput(event.target.value);
                        setFocused(true);
                      }}
                    />
                    <button className="icon-button" aria-label="Search" type="submit">
                      <Search size={16} />
                    </button>
                  </motion.form>
                ) : (
                  <motion.button
                    key="search-trigger"
                    type="button"
                    className="icon-button nav-search-trigger"
                    onClick={openSearch}
                    aria-label="Open search"
                    title="Search"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <Search size={18} />
                    <span>Search</span>
                  </motion.button>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {searchOpen && focused && input.trim() && (
                  <motion.ul
                    className="search-suggestions"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16 }}
                  >
                    {!suggestions.length && <li className="search-suggestions-empty">No matching suggestions. Press Enter to search more stories.</li>}
                    {suggestions.map(article => (
                      <li key={storyKey(article)}>
                        <StoryLink article={article}>
                          <span className="search-suggestion-thumb">
                            <StoryImage article={article} />
                          </span>
                          <span>
                            <span className="search-suggestion-meta">
                              <span>{categoryLabel(article)}</span>
                              {article.source && <span>{article.source}</span>}
                            </span>
                            <span className="search-suggestion-title">{article.headline}</span>
                          </span>
                        </StoryLink>
                      </li>
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              className="icon-button"
              onClick={reader?.toggleTheme}
              aria-label="Dark mode"
              aria-pressed={reader?.theme === 'dark'}
              title={reader?.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {reader?.theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <Link to="/bookmarks" className="icon-button" aria-label="Bookmarks" title="Bookmarks">
              <Bookmark size={18} />
              {bookmarks.length > 0 && (
                <span className="nav-badge" aria-hidden="true">
                  {bookmarks.length > 99 ? '99+' : bookmarks.length}
                </span>
              )}
            </Link>
            <Link
              to={user ? '/profile' : '/login'}
              className="icon-button"
              aria-label={user ? 'Profile' : 'Sign in'}
              title={user ? user.name || 'Profile' : 'Sign in'}
            >
              <User size={18} />
            </Link>
          </div>
        </div>
      </header>
      {menu && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <JustInTicker />
    </>
  );
}

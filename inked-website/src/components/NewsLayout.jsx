import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import Masthead from './Masthead';
import Footer from './Footer';
import StoryCard from './StoryCard';
import { storyKey } from '../editorial/news';

export function NewsLayout({ children, className = '' }) {
  return (
    <div className={'news-layout ' + className}>
      <Masthead />
      <motion.main
        id="main-content"
        className="edition-width"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </motion.main>
      <Footer />
    </div>
  );
}

export function SectionHeading({ title, to, linkText = 'View all', right }) {
  return (
    <div className="section-heading">
      <h2>{title}</h2>
      {right || (to && <Link to={to}>{linkText} <ArrowUpRight size={15} /></Link>)}
    </div>
  );
}

const gridVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.04 } },
};

export function StoryGrid({ stories, onImageError, animateOnScroll = true, compactMeta = false }) {
  return (
    <motion.div
      className="story-grid"
      variants={gridVariants}
      initial={animateOnScroll ? 'hidden' : false}
      animate={animateOnScroll ? undefined : 'visible'}
      whileInView={animateOnScroll ? 'visible' : undefined}
      viewport={{ once: true, amount: 0.05 }}
    >
      {stories.map(article => (
        <StoryCard
          key={storyKey(article)}
          article={article}
          onImageError={onImageError}
          compactMeta={compactMeta}
        />
      ))}
    </motion.div>
  );
}

export function FeedSkeleton({ count = 3 }) {
  return (
    <div className="skeleton-grid" role="status" aria-label="Loading stories">
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton-card" key={index}>
          <div className="skeleton-block skeleton-img" />
          <div className="skeleton-block skeleton-pad skeleton-eyebrow" />
          <div className="skeleton-block skeleton-pad skeleton-title" />
          <div className="skeleton-block skeleton-pad skeleton-title short" />
          <div className="skeleton-block skeleton-pad skeleton-meta" />
        </div>
      ))}
    </div>
  );
}

export function HomeHeroSkeleton() {
  return (
    <div className="skeleton-home" role="status" aria-label="Loading front page">
      <div className="pressra-hero">
        <div className="pressra-center-col">
          <div className="skeleton-block skeleton-hero-img" />
          <div className="skeleton-block skeleton-eyebrow" />
          <div className="skeleton-block skeleton-hero-title" />
          <div className="skeleton-block skeleton-hero-title short" />
          <div className="skeleton-block skeleton-meta" />
        </div>
        <div className="pressra-right-col">
          <div className="pressra-trending-head">
            <div className="skeleton-block skeleton-eyebrow" />
            <div className="skeleton-block skeleton-title short" />
          </div>
          <div className="pressra-trending-list">
            {Array.from({ length: 5 }).map((_, i) => (
              <div className="pressra-trending-item" key={i}>
                <div className="skeleton-block skeleton-num" />
                <div className="pressra-trending-copy">
                  <div className="skeleton-block skeleton-line" />
                  <div className="skeleton-block skeleton-line short" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="skeleton-section-gap">
        <div className="skeleton-block skeleton-section-title" />
        <FeedSkeleton count={6} />
      </div>
    </div>
  );
}

export function ArticleDetailSkeleton() {
  return (
    <div className="reader-layout-grid" role="status" aria-label="Loading article">
      <div className="reader-main-card">
        <div className="skeleton-block skeleton-eyebrow" style={{ marginBottom: 16 }} />
        <div className="skeleton-block skeleton-hero-title" style={{ marginBottom: 10 }} />
        <div className="skeleton-block skeleton-hero-title short" style={{ marginBottom: 18 }} />
        <div className="skeleton-block skeleton-meta" style={{ marginBottom: 24 }} />
        <div className="skeleton-block skeleton-hero-img" style={{ marginBottom: 26 }} />
        <div className="reader-loading-lines">
          <div className="skeleton-block" />
          <div className="skeleton-block" />
          <div className="skeleton-block" />
          <div className="skeleton-block short" />
        </div>
      </div>
      <aside className="reader-sidebar">
        <div className="reader-sidebar-card">
          <div className="skeleton-block skeleton-eyebrow" style={{ marginBottom: 16 }} />
          <div className="reader-loading-lines">
            {Array.from({ length: 4 }).map((_, i) => (
              <div className="skeleton-block" key={i} style={{ height: 52 }} />
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}

export function FeedStatus({ loading, error, retry, empty = 'No stories available.', skeleton }) {
  const [slow, setSlow] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [loading]);

  if (loading && online) {
    return (
      <>
        {slow && (
          <p className="feed-loading-message" role="status">
            The news server is waking up — loading stories in chunks…
          </p>
        )}
        {skeleton || <FeedSkeleton count={6} />}
      </>
    );
  }
  return (
    <div className="feed-status">
      <p role={error || !online ? 'alert' : undefined}>
        {!online ? 'You’re offline. Reconnect to load stories.' : error ? 'Stories are temporarily unavailable.' : empty}
      </p>
      {retry && <button type="button" className="outline-button" onClick={retry} disabled={!online}>Try again</button>}
    </div>
  );
}

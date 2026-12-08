import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import {
  NewsLayout,
  FeedSkeleton,
  FeedStatus,
  HomeHeroSkeleton,
  SectionHeading,
  StoryGrid,
} from '../components/NewsLayout';
import { StoryActions, StoryImage, StoryLink, StoryMeta } from '../components/StoryCard';
import { cardVariants } from '../editorial/motion';
import { categoryId, categoryLabel, newsData, storyExcerpt, storyImages, storyKey, useNews } from '../editorial/news';

const HOME_CHUNK_SIZE = 12;
const LATEST_STEP = 6;
const HOME_FEED = `feed?limit=${HOME_CHUNK_SIZE}&withImages=true`;

const exploreCategories = [
  { id: 'technology', feedKey: 'technology', label: 'Technology', sub: 'AI, software & hardware' },
  { id: 'business', feedKey: 'business', label: 'Business', sub: 'Markets & global economy' },
  { id: 'politics', feedKey: 'world', label: 'Politics', sub: 'World affairs & policy' },
  { id: 'sports', feedKey: 'sports', label: 'Sports', sub: 'Leagues, teams & athletes' },
  { id: 'entertainment', feedKey: 'entertainment', label: 'Entertainment', sub: 'Film, music & culture' },
  { id: 'lifestyle', feedKey: 'lifestyle', label: 'Lifestyle', sub: 'Design, travel & living' },
];

const sectionReveal = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.06 },
  transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
};

function distinctStories(stories) {
  return [...new Map(stories.map(story => [storyKey(story), story])).values()];
}

function useExploreImages(stories, sectionVisible) {
  const [fetched, setFetched] = useState({});

  const derived = useMemo(() => {
    const map = {};
    for (const cat of exploreCategories) {
      const match = stories.find(item => {
        const cid = categoryId(item);
        return (cid === cat.feedKey || cid === cat.id) && /^https?:\/\//i.test(item.image_link || '');
      });
      if (match) map[cat.id] = match.image_link;
    }
    return map;
  }, [stories]);

  useEffect(() => {
    if (!sectionVisible) return;
    const missing = exploreCategories.filter(cat => !derived[cat.id] && !fetched[cat.id]);
    if (!missing.length) return;

    const request = new AbortController();
    Promise.all(
      missing.map(async cat => {
        try {
          const batch = await newsData(`feed?limit=4&withImages=true&category=${cat.feedKey}`, {
            signal: request.signal,
          });
          const match = batch.find(item => /^https?:\/\//i.test(item.image_link || ''));
          return [cat.id, match?.image_link || null];
        } catch {
          return [cat.id, null];
        }
      })
    ).then(entries => {
      if (!request.signal.aborted) {
        setFetched(prev => ({ ...prev, ...Object.fromEntries(entries) }));
      }
    });
    return () => request.abort();
  }, [sectionVisible, derived, fetched]);

  return { ...fetched, ...derived };
}

export default function Home() {
  const { stories: initialStories, loading, error, retry } = useNews(HOME_FEED);
  const { stories: trendingImages } = useNews('trending?limit=10');
  const trending = trendingImages.slice(0, 6);

  const [extraStories, setExtraStories] = useState([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMorePages, setHasMorePages] = useState(true);
  const [latestCount, setLatestCount] = useState(LATEST_STEP);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [categoriesInView, setCategoriesInView] = useState(false);

  const [leadIndex, setLeadIndex] = useState(0);
  const [failedImages, setFailedImages] = useState([]);
  const [leadPaused, setLeadPaused] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [leadInteracting, setLeadInteracting] = useState(false);

  const heroRef = useRef(null);
  const categoriesRef = useRef(null);
  const prefetchedPage2 = useRef(false);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroParallax = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);

  const allStories = useMemo(
    () => distinctStories([...initialStories, ...extraStories]),
    [initialStories, extraStories]
  );

  // Background prefetch chunk 2 right after fast chunk 1 renders
  useEffect(() => {
    if (loading || prefetchedPage2.current || initialStories.length < HOME_CHUNK_SIZE) return;
    prefetchedPage2.current = true;
    const request = new AbortController();
    newsData(`${HOME_FEED}&page=2`, { signal: request.signal })
      .then(batch => {
        if (request.signal.aborted) return;
        setExtraStories(prev => distinctStories([...prev, ...batch]));
        setPage(2);
        if (batch.length < HOME_CHUNK_SIZE) setHasMorePages(false);
      })
      .catch(() => {});
    return () => request.abort();
  }, [loading, initialStories.length]);

  useEffect(() => {
    const el = categoriesRef.current;
    if (!el || !window.IntersectionObserver) {
      setCategoriesInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setCategoriesInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '250px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [loading]);

  const categoryImages = useExploreImages([...allStories, ...trendingImages], categoriesInView);

  const featuredPool = distinctStories([...trending, ...allStories]);
  const hasImage = article => storyImages(article).some(url => !failedImages.includes(url));
  const pictured = featuredPool.filter(hasImage);
  const heroPool = (pictured.length ? pictured : featuredPool).slice(0, 5);
  const activeLeadIdx = heroPool.length ? leadIndex % heroPool.length : 0;
  const lead = heroPool[activeLeadIdx];

  const leadKey = lead && storyKey(lead);
  const trendingList = (trending.length ? trending : allStories)
    .filter(article => storyKey(article) !== leadKey)
    .slice(0, 5);

  const trendingKeys = new Set(trendingList.map(storyKey));
  const isLatestCandidate = article =>
    hasImage(article) && storyKey(article) !== leadKey && !trendingKeys.has(storyKey(article));
  const latestFeed = allStories.filter(isLatestCandidate);
  const latestPool = latestFeed.length >= LATEST_STEP
    ? latestFeed
    : distinctStories([...latestFeed, ...trendingImages.filter(isLatestCandidate)]);
  const latestStories = latestPool.slice(0, latestCount);
  const hasMore = latestPool.length > latestCount || (initialStories.length === HOME_CHUNK_SIZE && hasMorePages);
  const latestKeys = new Set(latestStories.map(storyKey));

  function markImageFailed(image) {
    setFailedImages(previous => (previous.includes(image) ? previous : [...previous, image]));
  }

  const editorsPicks = featuredPool
    .filter(
      article =>
        storyKey(article) !== leadKey &&
        !trendingKeys.has(storyKey(article)) &&
        !latestKeys.has(storyKey(article)) &&
        hasImage(article)
    )
    .slice(0, 4);

  useEffect(() => {
    if (leadPaused || leadInteracting || heroPool.length < 2) return;
    const timer = setInterval(() => setLeadIndex(v => (v + 1) % heroPool.length), 8500);
    return () => clearInterval(timer);
  }, [leadPaused, leadInteracting, heroPool.length]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadMoreError(false);
    if (latestPool.length > latestCount) {
      setLatestCount(count => count + LATEST_STEP);
      return;
    }
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const batch = await newsData(`${HOME_FEED}&page=${nextPage}`);
      setExtraStories(prev => distinctStories([...prev, ...batch]));
      setPage(nextPage);
      if (batch.length < HOME_CHUNK_SIZE) setHasMorePages(false);
      setLatestCount(count => count + LATEST_STEP);
    } catch {
      setLoadMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  }

  const leadExcerpt = lead ? storyExcerpt(lead) : '';

  return (
    <NewsLayout className="home-layout">
      <div className="home-container">
        {!lead ? (
          <FeedStatus
            loading={loading}
            error={error}
            retry={retry}
            skeleton={<HomeHeroSkeleton />}
          />
        ) : (
          <section
            ref={heroRef}
            className="pressra-hero"
            aria-label="Top stories and trending news"
            onPointerEnter={() => setLeadInteracting(true)}
            onPointerLeave={() => setLeadInteracting(false)}
          >
            <article className="pressra-center-col">
              {hasImage(lead) && (
                <div className="pressra-center-media">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={storyKey(lead)}
                      className="pressra-center-media-inner"
                      style={{ y: heroParallax }}
                      initial={{ opacity: 0.45, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0.4 }}
                      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <StoryLink article={lead} aria-label={lead.headline}>
                        <StoryImage article={lead} eager onImageError={markImageFailed} />
                      </StoryLink>
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}

              {hasImage(lead) && (lead.image_credit || lead.source) && (
                <p className="pressra-caption">{lead.image_credit || lead.source}</p>
              )}

              <div className="pressra-center-head-row">
                <span className="pressra-kicker">
                  <span className="pressra-kicker-dot" aria-hidden="true" />
                  The Big Story
                </span>
                {heroPool.length > 1 && (
                  <div className="hero-controls">
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Previous featured story"
                      onClick={() => setLeadIndex(v => (v + heroPool.length - 1) % heroPool.length)}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <div className="hero-dots" role="group" aria-label="Choose featured story">
                      {heroPool.map((item, idx) => (
                        <button
                          key={storyKey(item)}
                          type="button"
                          className="hero-dot"
                          aria-label={'Story ' + (idx + 1)}
                          aria-current={idx === activeLeadIdx ? 'true' : undefined}
                          onClick={() => setLeadIndex(idx)}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label="Next featured story"
                      onClick={() => setLeadIndex(v => (v + 1) % heroPool.length)}
                    >
                      <ChevronRight size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      aria-label={leadPaused ? 'Play featured stories' : 'Pause featured stories'}
                      onClick={() => setLeadPaused(p => !p)}
                    >
                      {leadPaused ? <Play size={12} /> : <Pause size={12} />}
                    </button>
                  </div>
                )}
              </div>

              <h1>
                <StoryLink article={lead}>{lead.headline}</StoryLink>
              </h1>

              {leadExcerpt && <p className="pressra-center-excerpt">{leadExcerpt}</p>}

              <div className="pressra-center-footer">
                <StoryMeta article={lead} />
                <StoryActions article={lead} />
              </div>
            </article>

            <aside className="pressra-right-col" aria-labelledby="trending-sidebar-heading">
              <div className="pressra-trending-head">
                <div className="pressra-trending-head-top">
                  <span className="eyebrow">What’s Getting Attention</span>
                  <Link to="/trending">
                    View all <ArrowUpRight size={13} />
                  </Link>
                </div>
                <h2 id="trending-sidebar-heading">Trending Now</h2>
                <p>The conversations readers are following right now.</p>
              </div>
              <ol className="pressra-trending-list">
                {trendingList.map((article, idx) => {
                  const catId = categoryId(article);
                  return (
                    <li className="pressra-trending-item" key={storyKey(article)}>
                      <span className="pressra-trending-num" aria-hidden="true">{idx + 1}</span>
                      <div className="pressra-trending-copy">
                        <h3>
                          <StoryLink article={article}>{article.headline}</StoryLink>
                        </h3>
                        {catId ? (
                          <Link className="pressra-trending-cat" to={'/category/' + catId}>
                            {categoryLabel(article)}
                          </Link>
                        ) : (
                          <span className="pressra-trending-cat">{categoryLabel(article)}</span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </aside>
          </section>
        )}

        {/* The Latest */}
        {lead && !error && (
          <motion.section {...sectionReveal} viewport={{ once: true }} aria-labelledby="latest-heading">
            <div className="pressra-section-header">
              <div className="pressra-section-header-copy">
                <span className="pressra-kicker">
                  <span className="pressra-kicker-dot" aria-hidden="true" />
                  Freshly Published
                </span>
                <h2 id="latest-heading">The Latest</h2>
                <p>New reporting, useful perspectives and fresh ideas from across the Infroza newsroom.</p>
              </div>
              <Link to="/latest">
                View all <ArrowUpRight size={15} />
              </Link>
            </div>
            {latestStories.length ? (
              <StoryGrid stories={latestStories} onImageError={markImageFailed} />
            ) : (
              <FeedSkeleton count={6} />
            )}
            {loadingMore && (
              <div style={{ marginTop: 24 }}>
                <FeedSkeleton count={3} />
              </div>
            )}
            {hasMore && (
              <div className="feed-more">
                <button
                  type="button"
                  className="outline-button"
                  disabled={loadingMore}
                  onClick={loadMore}
                >
                  {loadingMore ? 'Loading stories…' : loadMoreError ? 'Try again' : 'Load more stories'}
                </button>
              </div>
            )}
          </motion.section>
        )}

        {/* Explore Categories */}
        <motion.section ref={categoriesRef} {...sectionReveal} aria-labelledby="categories-heading">
          <SectionHeading title="Explore Categories" />
          <motion.div
            className="categories-grid"
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.1 }}
            transition={{ staggerChildren: 0.05 }}
          >
            {exploreCategories.map(cat => (
              <motion.div key={cat.id} variants={cardVariants}>
                <Link className="category-tile" to={'/category/' + cat.id}>
                  <div className="category-tile-bg">
                    {categoryImages[cat.id] && (
                      <img src={categoryImages[cat.id]} alt="" loading="lazy" decoding="async" />
                    )}
                  </div>
                  <div className="category-tile-scrim" aria-hidden="true" />
                  <div className="category-tile-content">
                    <div>
                      <span className="category-tile-sub">{cat.sub}</span>
                      <h3>{cat.label}</h3>
                    </div>
                    <span className="category-tile-arrow" aria-hidden="true">
                      <ArrowRight size={15} />
                    </span>
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </motion.section>

        {/* Editor's Picks */}
        {editorsPicks.length > 0 && (
          <motion.section {...sectionReveal} aria-labelledby="editors-picks-heading">
            <SectionHeading title="Editor’s Picks" />
            <motion.div
              className="editors-grid"
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.1 }}
              transition={{ staggerChildren: 0.06 }}
            >
              {editorsPicks.map(article => {
                const catId = categoryId(article);
                return (
                  <motion.article className="editor-card" key={storyKey(article)} variants={cardVariants}>
                    <StoryLink article={article} aria-label={article.headline}>
                      <StoryImage article={article} />
                    </StoryLink>
                    <div className="editor-card-body">
                      {catId ? (
                        <Link className="category-pill subtle" to={'/category/' + catId}>
                          {categoryLabel(article)}
                        </Link>
                      ) : (
                        <span className="category-pill subtle">{categoryLabel(article)}</span>
                      )}
                      <h3>
                        <StoryLink article={article}>{article.headline}</StoryLink>
                      </h3>
                      <div className="story-card-bottom">
                        <StoryMeta article={article} />
                        <StoryActions article={article} />
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>
          </motion.section>
        )}
      </div>
    </NewsLayout>
  );
}

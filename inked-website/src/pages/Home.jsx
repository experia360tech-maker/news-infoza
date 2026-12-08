import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { NewsLayout, FeedStatus, SectionHeading, StoryGrid } from '../components/NewsLayout';
import { StoryActions, StoryImage, StoryLink, StoryMeta } from '../components/StoryCard';
import { cardVariants } from '../editorial/motion';
import { categoryId, categoryLabel, newsData, storyExcerpt, storyKey, useNews } from '../editorial/news';

const exploreCategories = [
  { id: 'technology', feedKey: 'technology', label: 'Technology', sub: 'AI, software & hardware' },
  { id: 'business', feedKey: 'business', label: 'Business', sub: 'Markets & global economy' },
  { id: 'politics', feedKey: 'world', label: 'Politics', sub: 'World affairs & policy' },
  { id: 'sports', feedKey: 'sports', label: 'Sports', sub: 'Leagues, teams & athletes' },
  { id: 'entertainment', feedKey: 'entertainment', label: 'Entertainment', sub: 'Film, music & culture' },
  { id: 'lifestyle', feedKey: 'lifestyle', label: 'Lifestyle', sub: 'Design, travel & living' },
];

const sectionReveal = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.08 },
  transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
};

function distinctStories(stories) {
  return [...new Map(stories.map(story => [storyKey(story), story])).values()];
}

function useExploreImages(active) {
  const [images, setImages] = useState({});
  useEffect(() => {
    if (!active) return;
    const request = new AbortController();
    Promise.all(
      exploreCategories.map(async cat => {
        try {
          const batch = await newsData('feed?limit=4&category=' + cat.feedKey, { signal: request.signal });
          const match = batch.find(item => /^https?:\/\//i.test(item.image_link || ''));
          return [cat.id, match?.image_link || null];
        } catch {
          return [cat.id, null];
        }
      })
    ).then(entries => {
      if (!request.signal.aborted) {
        setImages(Object.fromEntries(entries));
      }
    });
    return () => request.abort();
  }, [active]);
  return images;
}

export default function Home() {
  const { stories: initialStories, loading, error, retry } = useNews('feed?limit=30');
  const { stories: trending } = useNews('trending?limit=6');

  const [extraStories, setExtraStories] = useState([]);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);

  const [leadIndex, setLeadIndex] = useState(0);
  const [failedImages, setFailedImages] = useState([]);
  const [leadPaused, setLeadPaused] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [leadInteracting, setLeadInteracting] = useState(false);

  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroParallax = useTransform(scrollYProgress, [0, 1], ['0%', '8%']);

  const categoryImages = useExploreImages(!loading);

  const allStories = distinctStories([...initialStories, ...extraStories]);
  const featuredPool = distinctStories([...trending, ...allStories]);
  const pictured = featuredPool.filter(
    article => /^https?:\/\//i.test(article.image_link || '') && !failedImages.includes(article.image_link)
  );
  const heroPool = (pictured.length ? pictured : featuredPool).slice(0, 5);
  const activeLeadIdx = heroPool.length ? leadIndex % heroPool.length : 0;
  const lead = heroPool[activeLeadIdx];

  const remaining = featuredPool.filter(article => storyKey(article) !== (lead && storyKey(lead)));
  const leadCategory = lead && categoryLabel(lead);
  const leftStories = distinctStories([
    ...pictured.filter(article => storyKey(article) !== (lead && storyKey(lead)) && categoryLabel(article) !== leadCategory),
    ...remaining,
  ]).slice(0, 4);

  const usedInHero = new Set([lead, ...leftStories].filter(Boolean).map(storyKey));
  const trendingList = (trending.length ? trending : allStories)
    .filter(article => !usedInHero.has(storyKey(article)))
    .slice(0, 5);

  const trendingKeys = new Set(trendingList.map(storyKey));
  const latestPool = allStories.filter(
    article => !usedInHero.has(storyKey(article)) && !trendingKeys.has(storyKey(article))
  );
  const latestStories = latestPool.slice(0, 6 + extraStories.length);
  const latestKeys = new Set(latestStories.map(storyKey));

  const editorsPicks = remaining
    .filter(
      article =>
        !usedInHero.has(storyKey(article)) &&
        !trendingKeys.has(storyKey(article)) &&
        !latestKeys.has(storyKey(article)) &&
        /^https?:\/\//i.test(article.image_link || '')
    )
    .slice(0, 4);

  useEffect(() => {
    if (leadPaused || leadInteracting || heroPool.length < 2) return;
    const timer = setInterval(() => setLeadIndex(v => (v + 1) % heroPool.length), 8500);
    return () => clearInterval(timer);
  }, [leadPaused, leadInteracting, heroPool.length]);

  async function loadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const batch = await newsData(`feed?page=${nextPage}&limit=12`);
      setExtraStories(prev => distinctStories([...prev, ...batch]));
      setPage(nextPage);
      if (batch.length < 12) setHasMore(false);
    } catch {
      // Keep existing feed intact on transient error
    } finally {
      setLoadingMore(false);
    }
  }

  const leadExcerpt = lead ? storyExcerpt(lead) : '';

  return (
    <NewsLayout className="home-layout">
      <div className="home-container">
        {/* Pressra-Style 3-Column Editorial Front Grid */}
        {!lead ? (
          <FeedStatus loading={loading} error={error} retry={retry} />
        ) : (
          <section
            ref={heroRef}
            className="pressra-hero"
            aria-label="Top stories and trending news"
            onPointerEnter={() => setLeadInteracting(true)}
            onPointerLeave={() => setLeadInteracting(false)}
          >
            {/* Left Column: 1 featured thumbnail story + 3 headline stories */}
            <div className="pressra-left-col">
              {leftStories.map((article, idx) => {
                const catId = categoryId(article);
                const excerpt = idx === 0 ? storyExcerpt(article) : '';
                return (
                  <article className="pressra-left-item" key={storyKey(article)}>
                    {idx === 0 && (
                      <StoryLink article={article} aria-label={article.headline}>
                        <StoryImage
                          article={article}
                          eager
                          onImageError={image =>
                            setFailedImages(prev => (prev.includes(image) ? prev : [...prev, image]))
                          }
                        />
                      </StoryLink>
                    )}
                    {catId ? (
                      <Link className="eyebrow" to={'/category/' + catId}>
                        {categoryLabel(article)}
                      </Link>
                    ) : (
                      <span className="eyebrow">{categoryLabel(article)}</span>
                    )}
                    <h3>
                      <StoryLink article={article}>{article.headline}</StoryLink>
                    </h3>
                    {excerpt && <p className="pressra-left-excerpt">{excerpt}</p>}
                    <StoryMeta article={article} />
                  </article>
                );
              })}
            </div>

            {/* Center Column: The Big Story */}
            <article className="pressra-center-col">
              <div className="pressra-center-media">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={storyKey(lead)}
                    className="pressra-center-media-inner"
                    style={{ y: heroParallax }}
                    initial={{ opacity: 0.45, scale: 1.03 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.4 }}
                    transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <StoryLink article={lead} aria-label={lead.headline}>
                      <StoryImage
                        article={lead}
                        eager
                        onImageError={image =>
                          setFailedImages(prev => (prev.includes(image) ? prev : [...prev, image]))
                        }
                      />
                    </StoryLink>
                  </motion.div>
                </AnimatePresence>
              </div>

              {(lead.image_credit || lead.source) && (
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

            {/* Right Column: Trending Now (Pressra numbered list) */}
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

        {/* The Latest (Pressra Screenshot 2) */}
        {latestStories.length > 0 && (
          <motion.section {...sectionReveal} aria-labelledby="latest-heading">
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
            <StoryGrid stories={latestStories} />
            {hasMore && (
              <div className="feed-more">
                <button
                  type="button"
                  className="outline-button"
                  disabled={loadingMore}
                  onClick={loadMore}
                >
                  {loadingMore ? 'Loading stories…' : 'Load more stories'}
                </button>
              </div>
            )}
          </motion.section>
        )}

        {/* Explore Categories */}
        <motion.section {...sectionReveal} aria-labelledby="categories-heading">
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
                      <img src={categoryImages[cat.id]} alt="" loading="lazy" />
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

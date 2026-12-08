import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { FeedSkeleton, FeedStatus, NewsLayout, StoryGrid } from '../components/NewsLayout';
import StoryCard from '../components/StoryCard';
import { categories, newsData, storyImages, storyKey, storyMatches, useNews } from '../editorial/news';

const descriptions = {
  world: 'International reporting, diplomacy and global affairs.',
  politics: 'Policy, governance, diplomacy and global affairs.',
  technology: 'The companies, products and ideas shaping technology.',
  business: 'Markets, companies and the global economy.',
  space: 'Spaceflight, astronomy and exploration.',
  sports: 'The latest from teams, athletes and competitions.',
  entertainment: 'Film, television, music and culture.',
  health: 'Medical research, public health and wellness.',
  lifestyle: 'Design, travel, food and everyday living.',
};

export default function Category({ mode = 'category' }) {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const isLatest = mode === 'latest';
  const query = (params.get('q') || '').trim();
  const category = id?.toLowerCase();
  const topic = params.get('topic');
  const latestTopic = categories.find(([key]) => key === topic)?.[0] || '';
  const apiCategory = isLatest ? latestTopic : category === 'politics' ? 'world' : category;
  const label =
    category === 'politics'
      ? 'Politics'
      : categories.find(([key]) => key === category)?.[1] || id;

  return (
    <NewsLayout className={isLatest ? 'latest-layout' : ''}>
      <header className="page-heading">
        {!isLatest && <Link className="eyebrow" to="/"><ArrowLeft size={13} /> Home</Link>}
        <h1>
          {{ category: label, latest: 'Latest News', trending: 'Trending News', search: 'Search Results' }[mode]}
        </h1>
        {mode === 'category' && descriptions[category] && <p>{descriptions[category]}</p>}
        {mode === 'search' && query && <p>Stories matching “{query}”</p>}
        {isLatest && (
          <div className="latest-topics" role="group" aria-label="Filter latest news by topic">
            {[['', 'All'], ...categories].map(([key, name]) => (
              <button
                key={key}
                type="button"
                aria-pressed={latestTopic === key}
                onClick={() => setParams(key ? { topic: key } : {})}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </header>
      {mode === 'trending' ? (
        <Trending />
      ) : (
        <PagedStories
          key={JSON.stringify([mode, apiCategory, query])}
          mode={mode}
          category={apiCategory}
          query={query}
        />
      )}
    </NewsLayout>
  );
}

function Trending() {
  const { stories, loading, error, retry } = useNews('trending?limit=18');
  const pictured = stories.filter(article => storyImages(article).length > 0);
  return (
    <section className="feed-page pictured-feed">
      {pictured.length ? <StoryGrid stories={pictured} /> : <FeedStatus loading={loading} error={error} retry={retry} />}
    </section>
  );
}

function PagedStories({ mode, category, query }) {
  const [result, setResult] = useState({ page: 0, stories: [], more: true });
  const [loading, setLoading] = useState(1);
  const [error, setError] = useState(false);
  const sentinel = useRef(null);
  const isSearch = mode === 'search';

  useEffect(() => {
    if (!loading || (isSearch && !query)) return;
    const request = new AbortController();
    const limit = isSearch ? 24 : 12;
    const params = new URLSearchParams({ page: loading, limit, withImages: 'true' });
    if (category) params.set('category', category);
    newsData('feed?' + params, { signal: request.signal })
      .then(batch => {
        setResult(previous => {
          const stories = new Map(previous.stories.map(article => [storyKey(article), article]));
          batch.forEach(article => stories.set(storyKey(article), article));
          return { page: loading, stories: [...stories.values()], more: batch.length === limit };
        });
        setError(false);
        setLoading(0);
      })
      .catch(() => {
        if (request.signal.aborted) return;
        setError(true);
        setLoading(0);
      });
    return () => request.abort();
  }, [category, isSearch, mode, query, loading]);

  useEffect(() => {
    if (mode !== 'latest' || loading || error || !result.more || !sentinel.current || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setLoading(result.page + 1);
      },
      { rootMargin: '400px' }
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [mode, loading, error, result.more, result.page]);

  if (isSearch && !query) {
    return <FeedStatus empty="Enter a headline, topic or publisher in the search bar." />;
  }

  const stories = result.stories.filter(
    article => storyImages(article).length > 0 && (!isSearch || storyMatches(article, query))
  );
  const featured = mode === 'category' ? stories[0] : null;

  return (
    <section className="feed-page pictured-feed">
      {featured && <StoryCard article={featured} variant="feature" heading="h2" />}
      {stories.length > 0 && (
        <StoryGrid
          stories={featured ? stories.slice(1) : stories}
          animateOnScroll={mode !== 'latest'}
          compactMeta={mode === 'latest'}
        />
      )}
      {loading > 1 && (
        <div style={{ marginTop: 24 }}>
          <FeedSkeleton count={3} />
        </div>
      )}
      {(!stories.length || error) && (
        <FeedStatus
          loading={loading === 1}
          error={error}
          retry={error ? () => setLoading(result.page + 1) : undefined}
          empty={
            isSearch && result.more
              ? 'No matches in the stories searched so far.'
              : isSearch
              ? 'No matching stories.'
              : 'No stories with images in this section.'
          }
        />
      )}
      {result.more && (
        <div className="feed-more">
          <button
            type="button"
            className="outline-button"
            disabled={!!loading}
            onClick={() => setLoading(result.page + 1)}
          >
            {loading ? 'Loading…' : error ? 'Try again' : isSearch ? 'Search older stories' : 'Load more stories'}
          </button>
        </div>
      )}
      {result.page > 0 && <div ref={sentinel} />}
    </section>
  );
}

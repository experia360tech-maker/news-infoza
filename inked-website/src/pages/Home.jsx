import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { NewsLayout, FeedStatus, SectionHeading, StoryGrid } from '../components/NewsLayout';
import QuickReads from '../components/QuickReads';
import StoryCard, { StoryLink } from '../components/StoryCard';
import { categories, categoryLabel, newsData, readMinutes, storyKey, useNews } from '../editorial/news';
import { useReader } from '../editorial/reader';

function BreakingTicker({ stories }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [interacting, setInteracting] = useState(false);
  const count = stories.length;
  useEffect(() => {
    if (paused || interacting || count < 2) return;
    const timer = setInterval(() => setIndex(value => (value + 1) % count), 7000);
    return () => clearInterval(timer);
  }, [count, paused, interacting]);

  if (!count) return null;
  return <section className="breaking-ticker" aria-label="Breaking news"
    onPointerEnter={() => setInteracting(true)} onPointerLeave={() => setInteracting(false)}>
    <strong><i /> Breaking news</strong>
    <StoryLink key={storyKey(stories[index % count])} article={stories[index % count]}>{stories[index % count].headline}</StoryLink>
    {count > 1 && <div className="ticker-controls">
      <button type="button" className="icon-button" onClick={() => setIndex(value => (value + count - 1) % count)} aria-label="Previous headline"><ChevronLeft size={17} /></button>
      <button type="button" className="icon-button" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play ticker' : 'Pause ticker'}>{paused ? <Play size={14} /> : <Pause size={15} />}</button>
      <button type="button" className="icon-button" onClick={() => setIndex(value => (value + 1) % count)} aria-label="Next headline"><ChevronRight size={17} /></button>
    </div>}
  </section>;
}

function useCategoryEditions(active) {
  const [sections, setSections] = useState([]);
  useEffect(() => {
    if (!active) return;
    const request = new AbortController();
    Promise.all(categories.map(async ([id, label]) => {
      try {
        const stories = await newsData('feed?limit=4&category=' + id, { signal: request.signal });
        return { id, label, stories };
      } catch {
        return { id, label, stories: [] };
      }
    })).then(results => {
      if (!request.signal.aborted) setSections(results.filter(section => section.stories.length));
    });
    return () => request.abort();
  }, [active]);
  return sections;
}

function distinctStories(stories) {
  return [...new Map(stories.map(story => [storyKey(story), story])).values()];
}

export default function Home() {
  const { stories, loading, error, retry } = useNews('feed?limit=30');
  const { stories: trending, loading: trendingLoading, error: trendingError, retry: retryTrending } = useNews('trending?limit=6');
  const { user, reads } = useReader();
  const editions = useCategoryEditions(!loading);
  const interests = user?.preferredTopics?.join(',') || '';
  const { stories: recommended } = useNews(interests ? 'interests?topics=' + encodeURIComponent(interests) : null);
  const [leadIndex, setLeadIndex] = useState(0);
  const [failedImages, setFailedImages] = useState([]);
  const [leadPaused, setLeadPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [leadInteracting, setLeadInteracting] = useState(false);

  const featured = distinctStories([
    ...stories.slice(0, 1),
    ...editions.flatMap(section => section.stories.slice(0, 2)),
    ...trending, ...stories,
  ]);
  const pictured = featured.filter(article => /^https?:\/\//i.test(article.image_link || ''));
  const usableImages = pictured.filter(article => !failedImages.includes(article.image_link));
  const leadPool = (usableImages.length ? usableImages : featured).slice(0, 5);
  const lead = leadPool[leadIndex % leadPool.length];
  const secondary = [...usableImages, ...featured.filter(article => !usableImages.includes(article))].filter(article => article !== lead);
  const leadCategory = lead && categoryLabel(lead);
  const topSecondary = distinctStories([
    ...usableImages.filter(article => article !== lead && categoryLabel(article) !== leadCategory), ...secondary,
  ]).slice(0, 2);
  const latest = stories.filter(article => article !== lead && !topSecondary.some(item => storyKey(item) === storyKey(article)));
  const quickReads = secondary.map(article => ({ article, minutes: readMinutes(article) }))
    .filter(item => item.minutes <= 5).slice(0, 8).map(item => item.article);
  const otherStories = secondary.filter(article => !topSecondary.includes(article));
  const mostRead = stories.filter(article => reads[storyKey(article)])
    .sort((a, b) => reads[storyKey(b)] - reads[storyKey(a)]).slice(0, 5);

  useEffect(() => {
    if (leadPaused || leadInteracting || leadPool.length < 2) return;
    const timer = setInterval(() => setLeadIndex(value => (value + 1) % leadPool.length), 9000);
    return () => clearInterval(timer);
  }, [leadPaused, leadInteracting, leadPool.length]);

  return <NewsLayout className="home-layout">
    <div className="front-opening">
      <div className="edition-width">
        <BreakingTicker stories={stories.slice(0, 5)} />
        <header className="front-heading">
          <div className="front-title-row">
            <h1>Top stories<span aria-hidden="true">.</span></h1>
            {quickReads.length > 0 && <a href="#quick-reads-heading">Quick reads <ArrowDown size={15} /></a>}
          </div>
          <nav className="topic-strip" aria-label="Explore topics">
            {categories.map(([id, label]) => <Link key={id} to={'/category/' + id}>{label}</Link>)}
          </nav>
        </header>
        {!lead ? <FeedStatus loading={loading} error={error} retry={retry} /> : <>
          <div className="front-grid">
            <section className="front-lead" aria-label="Featured stories" onPointerEnter={() => setLeadInteracting(true)}
              onPointerLeave={() => setLeadInteracting(false)} onFocus={() => setLeadInteracting(true)}
              onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setLeadInteracting(false); }}>
              <StoryCard key={storyKey(lead)} article={lead} variant="lead" heading="h2"
                onImageError={image => setFailedImages(previous => previous.includes(image) ? previous : [...previous, image])} />
              {leadPool.length > 1 && <div className="lead-controls">
                <button type="button" className="icon-button" aria-label="Previous featured story"
                  onClick={() => setLeadIndex(value => (value + leadPool.length - 1) % leadPool.length)}><ChevronLeft size={19} /></button>
                <span>{leadIndex % leadPool.length + 1} / {leadPool.length}</span>
                <button type="button" className="icon-button" aria-label="Next featured story"
                  onClick={() => setLeadIndex(value => (value + 1) % leadPool.length)}><ChevronRight size={19} /></button>
                <button type="button" className="icon-button" aria-label={leadPaused ? 'Play featured stories' : 'Pause featured stories'}
                  onClick={() => setLeadPaused(!leadPaused)}>{leadPaused ? <Play size={14} /> : <Pause size={15} />}</button>
              </div>}
            </section>
            <aside className="front-latest">
              <SectionHeading title="Latest news" to="/latest" />
              {latest.slice(0, 4).map(article =>
                <StoryCard article={article} key={storyKey(article)} variant="compact" />)}
            </aside>
          </div>
        </>}
      </div>
    </div>
    <div className="edition-width front-sections">
      {lead && <>
        {quickReads.length > 0 && <QuickReads stories={quickReads} />}
        {topSecondary.length > 0 && <section className="front-followup home-section">
          <SectionHeading title="Also in the news" />
          <div className="front-secondary">
            {topSecondary.map(article => <StoryCard article={article} key={storyKey(article)}
              onImageError={image => setFailedImages(previous => previous.includes(image) ? previous : [...previous, image])} />)}
          </div>
        </section>}
        <div className="home-split">
          <section className="home-section">
            <SectionHeading title="Editor’s picks" />
            <StoryGrid stories={otherStories.slice(0, 3)} />
          </section>
          <section className="home-section">
            <SectionHeading title="Trending" to="/trending" />
            {trending.length ? trending.slice(0, 4).map((article, index) =>
              <StoryCard article={article} key={storyKey(article)} variant="compact" rank={index + 1} />)
              : <FeedStatus loading={trendingLoading} error={trendingError} retry={retryTrending} />}
          </section>
        </div>
        <div className="home-split">
          <section className="home-section">
            <SectionHeading title="Recommended for you" />
            <StoryGrid stories={recommended.length ? recommended : otherStories.slice(3, 6)} />
          </section>
          <section className="home-section">
            <SectionHeading title="Most read" />
            <p className="section-note">Based on your reading on this device</p>
            {mostRead.length ? mostRead.map((article, index) =>
              <StoryCard article={article} key={storyKey(article)} variant="compact" rank={index + 1} />)
              : <p className="section-note">Open stories to start building your list.</p>}
          </section>
        </div>
      </>}
      {editions.map(({ id, label, stories: sectionStories }) => <section className="home-section" key={id}>
        <SectionHeading title={label} to={'/category/' + id} />
        <StoryGrid stories={sectionStories.slice(0, 3)} />
      </section>)}
    </div>
  </NewsLayout>;
}

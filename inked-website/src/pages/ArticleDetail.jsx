import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ExternalLink, Volume2, VolumeX } from 'lucide-react';
import { FeedStatus, NewsLayout, SectionHeading, StoryGrid } from '../components/NewsLayout';
import StoryCard, { StoryActions, StoryImage, StoryLink, StoryMeta } from '../components/StoryCard';
import { categoryLabel, newsData, plainText, storyExcerpt, storyKey, storyPath, useNews } from '../editorial/news';
import { useReader } from '../editorial/reader';
import { mainApiClient } from '../lib/axios';

// Clean raw article text without dropping valid news paragraphs
function cleanArticleText(article) {
  if (!article) return [];
  
  // Pick the richest available text source
  let rawText = '';
  if (article.detailed_description && article.detailed_description.trim().length > 0) {
    rawText = article.detailed_description;
  } else if (article.content && article.content.trim().length > 0) {
    rawText = article.content;
  } else if (article.description && article.description.trim().length > 0) {
    rawText = article.description;
  } else if (article.summary && article.summary.trim().length > 0) {
    rawText = article.summary;
  }

  if (!rawText || rawText.trim().length === 0) return [];

  // Remove API truncation noise tags
  const sanitized = plainText(rawText)
    .replace(/\[\+?\s*\d+\s*(?:chars?|characters?)\s*\]/gi, '')
    .replace(/\[\s*\.{3}\s*\d+\s*(?:chars?|characters?)\s*\]/gi, '')
    .replace(/\s*\.{3}\s*$/, '')
    .trim();

  // Split into paragraphs by newline
  let lines = sanitized.split(/\n+/).map(l => l.trim()).filter(Boolean);
  
  // If only 1 long block of text without newlines, split into clean readable paragraphs (3-4 sentences per paragraph)
  if (lines.length === 1 && lines[0].length > 300) {
    const sentences = lines[0].match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [lines[0]];
    const grouped = [];
    let currentGroup = '';
    for (let i = 0; i < sentences.length; i++) {
      currentGroup += sentences[i];
      if ((i + 1) % 3 === 0 || i === sentences.length - 1) {
        grouped.push(currentGroup.trim());
        currentGroup = '';
      }
    }
    lines = grouped.filter(Boolean);
  }

  const boilerplate = [
    /copyright©/i, /all rights reserved/i, /please abide by our community guidelines/i,
    /^join (?:the )?conversation/i, /^share your thoughts in the comments/i, /you are logged in/i, /subscribed with another email/i, /terms & conditions/i
  ];

  const paragraphs = [];
  const seen = new Set();

  for (const line of lines) {
    const key = line.toLowerCase().slice(0, 100);
    if (seen.has(key)) continue;
    seen.add(key);

    if (boilerplate.some(p => p.test(line))) continue;

    const cleaned = line.replace(/\[\+?\s*\d+\s*(?:chars?|characters?)\s*\]/gi, '').trim();
    if (cleaned.length > 0) {
      paragraphs.push(cleaned);
    }
  }

  return paragraphs;
}

export default function ArticleDetail() {
  const { title } = useParams();
  const [params] = useSearchParams();
  const { state, key } = useLocation();
  return <ArticleReader key={key} title={title} id={params.get('id')} initialArticle={state?.article} />;
}

function ArticleReader({ title, id, initialArticle }) {
  const [article, setArticle] = useState(initialArticle);
  const [loading, setLoading] = useState(!initialArticle && !!(title || id));
  const [error, setError] = useState(false);
  const [tab, setTab] = useState('Related');
  const [size, setSize] = useState('regular');
  const [view, setView] = useState('full');
  const [speaking, setSpeaking] = useState(false);
  const { recordRead } = useReader();
  const marked = useRef(false);
  const { stories: current, loading: currentLoading } = useNews(article ? 'feed?limit=24' : null);
  const { stories: trending, loading: trendingLoading } = useNews(article ? 'trending?limit=8' : null);
  const paragraphs = useMemo(() => cleanArticleText(article), [article]);
  const summary = article ? storyExcerpt({ summary: article.summary, description: article.description }) : '';
  const key = article && storyKey(article);

  useEffect(() => {
    if (initialArticle || (!title && !id)) return;
    const request = new AbortController();
    const config = { signal: request.signal };
    async function resolve() {
      try {
        if (id) {
          const { data } = await mainApiClient.get('/api/article/' + encodeURIComponent(id), config);
          if (data.success && data.data) {
            setArticle(data.data);
            return;
          }
        }
        const stories = await newsData('feed?limit=80', config);
        const normalized = title?.trim().toLowerCase();
        setArticle(stories.find(story => story.headline?.trim().toLowerCase() === normalized)
          || (normalized && stories.find(story => story.headline?.toLowerCase().includes(normalized.slice(0, 30)))));
      } catch {
        if (!request.signal.aborted) setError(true);
      } finally {
        if (!request.signal.aborted) setLoading(false);
      }
    }
    resolve();
    return () => request.abort();
  }, [id, title, initialArticle]);

  useEffect(() => {
    if (key && !marked.current) {
      marked.current = true;
      recordRead(key);
    }
  }, [key, recordRead]);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function listen() {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const voice = new SpeechSynthesisUtterance(summary || paragraphs.slice(0, 3).join(' ') || article.headline);
    voice.onend = voice.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(voice);
    setSpeaking(true);
  }

  if (!article) return <NewsLayout><header className="page-heading"><h1>Article</h1></header>
    <FeedStatus loading={loading} error={error} empty="This article could not be found." />
    {!loading && <Link className="text-link" to="/latest">Browse latest news <ArrowRight size={15} /></Link>}
  </NewsLayout>;

  const latest = current.filter(story => storyKey(story) !== key);
  const popular = trending.filter(story => storyKey(story) !== key);
  const related = [...latest.filter(story => categoryLabel(story) === categoryLabel(article)),
    ...latest.filter(story => categoryLabel(story) !== categoryLabel(article))];
  const picks = latest.filter(story => story.image_link);
  const discovery = { Related: related, Trending: popular, 'Editor’s picks': picks, Latest: latest };
  const index = current.findIndex(story => storyKey(story) === key);
  const previous = index > 0 ? current[index - 1] : index === -1 ? latest[0] : null;
  const next = index >= 0 ? current[index + 1] : latest[1];
  const minutes = Math.max(1, Math.ceil(paragraphs.join(' ').split(/\s+/).length / 200));
  const articleUrl = new URL(storyPath(article), window.location.origin).href;
  const sourceUrl = /^https?:\/\//i.test(article.link || '') ? article.link : null;

  return <NewsLayout className="article-layout">
    <header className="reader-heading">
      <div className="reader-breadcrumb"><Link to="/"><ArrowLeft size={15} /> Home</Link><span>{categoryLabel(article)}</span></div>
      <h1>{article.headline}</h1>
      {summary && <p className="reader-deck">{summary}</p>}
      <div className="reader-byline">
        <StoryMeta article={article} minutes={minutes} />
        <div className="reader-share">
          <StoryActions article={article} />
          <a className="text-link" href={'mailto:?subject=' + encodeURIComponent(article.headline) + '&body=' + encodeURIComponent(articleUrl)}>Email</a>
          <a className="text-link" href={'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(articleUrl)}
            target="_blank" rel="noreferrer">LinkedIn</a>
        </div>
      </div>
    </header>
    {article.image_link && <figure className="reader-cover">
      <StoryImage article={article} eager />
      {(article.image_credit || article.source) && <figcaption>{article.image_credit || article.source}</figcaption>}
    </figure>}
    <div className="reader-grid">
      <article>
        <div className="reader-controls">
          <div role="group" aria-label="Reading mode">
            <button aria-pressed={view === 'full'} onClick={() => setView('full')}>Full story</button>
            <button aria-pressed={view === 'summary'} onClick={() => setView('summary')}>Takeaways</button>
          </div>
          <div role="group" aria-label="Text size">
            {[['small', 'A−'], ['regular', 'A'], ['large', 'A+']].map(([value, label]) =>
              <button key={value} aria-label={value + ' text'} aria-pressed={size === value} onClick={() => setSize(value)}>{label}</button>)}
          </div>
          {'speechSynthesis' in window && <button className="text-link" onClick={listen}>
            {speaking ? <VolumeX size={17} /> : <Volume2 size={17} />} {speaking ? 'Stop' : 'Listen'}
          </button>}
        </div>
        <div className={'reader-prose reader-' + size}>
          {view === 'summary' ? <p>{summary || 'A summary is unavailable for this story.'}</p>
            : paragraphs.length ? paragraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)
              : <p>Visit the publisher for the full story.</p>}
        </div>
        {sourceUrl && <div className="reader-source">
          <a href={sourceUrl} className="outline-button" target="_blank" rel="noreferrer">
            Read at {article.source || 'the original source'} <ExternalLink size={15} />
          </a>
        </div>}
        {(previous || next) && <nav className="reader-neighbors" aria-label="Adjacent articles">
          {previous && <StoryLink article={previous}><span><ArrowLeft size={14} /> Previous article</span>{previous.headline}</StoryLink>}
          {next && <StoryLink article={next}><span>Next article <ArrowRight size={14} /></span>{next.headline}</StoryLink>}
        </nav>}
      </article>
      <aside className="reader-aside">
        <SectionHeading title="Trending" to="/trending" />
        {popular.length ? popular.slice(0, 5).map((story, i) =>
          <StoryCard variant="compact" article={story} rank={i + 1} key={storyKey(story)} />)
          : <FeedStatus loading={trendingLoading} />}
      </aside>
    </div>
    <section className="home-section">
      <SectionHeading title="More to read" />
      <div className="reader-controls discovery-controls" role="group" aria-label="Discover articles">
        {Object.keys(discovery).map(label => <button key={label} aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>)}
      </div>
      {discovery[tab].length ? <StoryGrid stories={discovery[tab].slice(0, 6)} />
        : <FeedStatus loading={tab === 'Trending' ? trendingLoading : currentLoading} />}
    </section>
  </NewsLayout>;
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ExternalLink, Volume2, VolumeX } from 'lucide-react';
import { FeedStatus, NewsLayout, SectionHeading, StoryGrid } from '../components/NewsLayout';
import { StoryActions, StoryImage, StoryLink, StoryMeta } from '../components/StoryCard';
import { categoryId, categoryLabel, newsData, plainText, storyExcerpt, storyImages, storyKey, storyPath, useNews } from '../editorial/news';
import { useReader } from '../editorial/reader';
import { mainApiClient } from '../lib/axios';

function cleanArticleText(article) {
  if (!article) return [];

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

  const sanitized = plainText(rawText)
    .replace(/\[\+?\s*\d+\s*(?:chars?|characters?)\s*\]/gi, '')
    .replace(/\[\s*\.{3}\s*\d+\s*(?:chars?|characters?)\s*\]/gi, '')
    .replace(/\s*\.{3}\s*$/, '')
    .trim();

  let lines = sanitized.split(/\n+/).map(l => l.trim()).filter(Boolean);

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
    /^join (?:the )?conversation/i, /^share your thoughts in the comments/i,
    /you are logged in/i, /subscribed with another email/i, /terms & conditions/i,
  ];

  const paragraphs = [];
  const seen = new Set();

  for (const line of lines) {
    const key = line.toLowerCase().slice(0, 100);
    if (seen.has(key)) continue;
    seen.add(key);

    if (boilerplate.some(p => p.test(line))) continue;

    const cleaned = line.replace(/\[\+?\s*\d+\s*(?:chars?|characters?)\s*\]/gi, '').trim();
    if (cleaned.length > 0) paragraphs.push(cleaned);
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
  const [size, setSize] = useState('regular');
  const [view, setView] = useState('full');
  const [speaking, setSpeaking] = useState(false);
  const [progress, setProgress] = useState(0);
  const { recordRead } = useReader();
  const marked = useRef(false);
  const { stories: current, loading: currentLoading } = useNews(article ? 'feed?limit=24' : null);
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
        setArticle(
          stories.find(story => story.headline?.trim().toLowerCase() === normalized) ||
            (normalized && stories.find(story => story.headline?.toLowerCase().includes(normalized.slice(0, 30))))
        );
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

  useEffect(() => {
    function onScroll() {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      setProgress(total > 0 ? Math.min(100, Math.max(0, (window.scrollY / total) * 100)) : 0);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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

  if (!article) {
    return (
      <NewsLayout>
        <header className="page-heading"><h1>Article</h1></header>
        <FeedStatus loading={loading} error={error} empty="This article could not be found." />
        {!loading && <Link className="text-link" to="/latest">Browse latest news <ArrowRight size={15} /></Link>}
      </NewsLayout>
    );
  }

  const latest = current.filter(story => storyKey(story) !== key);
  const related = [
    ...latest.filter(story => categoryLabel(story) === categoryLabel(article)),
    ...latest.filter(story => categoryLabel(story) !== categoryLabel(article)),
  ];
  const index = current.findIndex(story => storyKey(story) === key);
  const previous = index > 0 ? current[index - 1] : index === -1 ? latest[0] : null;
  const next = index >= 0 ? current[index + 1] : latest[1];
  const minutes = Math.max(1, Math.ceil(paragraphs.join(' ').split(/\s+/).length / 200));
  const articleUrl = new URL(storyPath(article), window.location.origin).href;
  const sourceUrl = /^https?:\/\//i.test(article.link || '') ? article.link : null;
  const catId = categoryId(article);

  return (
    <NewsLayout className="article-layout">
      <div className="reading-progress-track" aria-hidden="true">
        <div className="reading-progress-bar" style={{ width: progress + '%' }} />
      </div>

      <header className="reader-heading">
        <div className="reader-breadcrumb">
          <Link to="/"><ArrowLeft size={15} /> Back to Home</Link>
          {catId ? (
            <Link className="category-pill subtle" to={'/category/' + catId}>{categoryLabel(article)}</Link>
          ) : (
            <span className="category-pill subtle">{categoryLabel(article)}</span>
          )}
        </div>
        <h1>{article.headline}</h1>
        {summary && <p className="reader-deck">{summary}</p>}
        <div className="reader-byline">
          <StoryMeta article={article} minutes={minutes} />
          <div className="reader-share">
            <StoryActions article={article} />
            <a
              className="text-link"
              href={'mailto:?subject=' + encodeURIComponent(article.headline) + '&body=' + encodeURIComponent(articleUrl)}
            >
              Email
            </a>
            <a
              className="text-link"
              href={'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(articleUrl)}
              target="_blank"
              rel="noreferrer"
            >
              LinkedIn
            </a>
          </div>
        </div>
      </header>

      {storyImages(article).length > 0 && (
        <figure className="reader-cover">
          <StoryImage article={article} eager />
          {(article.image_credit || article.source) && (
            <figcaption>{article.image_credit || article.source}</figcaption>
          )}
        </figure>
      )}

      <article className="reader-article-body">
        <div className="reader-controls">
          <div role="group" aria-label="Reading mode">
            <button aria-pressed={view === 'full'} onClick={() => setView('full')}>Full story</button>
            <button aria-pressed={view === 'summary'} onClick={() => setView('summary')}>Key takeaways</button>
          </div>
          <div role="group" aria-label="Text size">
            {[['small', 'A−'], ['regular', 'A'], ['large', 'A+']].map(([value, label]) => (
              <button
                key={value}
                aria-label={value + ' text'}
                aria-pressed={size === value}
                onClick={() => setSize(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {'speechSynthesis' in window && (
            <button type="button" className="text-link" onClick={listen}>
              {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />} {speaking ? 'Stop audio' : 'Listen'}
            </button>
          )}
        </div>

        <div className={'reader-prose reader-' + size}>
          {view === 'summary' ? (
            <p>{summary || 'A summary is unavailable for this story.'}</p>
          ) : paragraphs.length ? (
            paragraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)
          ) : (
            <p>Visit the original publisher to read the full story.</p>
          )}
        </div>

        {sourceUrl && (
          <div className="reader-source">
            <div>
              <p className="eyebrow">Original Publisher</p>
              <p>Reported by <strong>{article.source || 'the publisher'}</strong>.</p>
            </div>
            <a href={sourceUrl} className="outline-button" target="_blank" rel="noreferrer">
              Read at {article.source || 'source'} <ExternalLink size={15} />
            </a>
          </div>
        )}

        {(previous || next) && (
          <nav className="reader-neighbors" aria-label="Adjacent articles">
            {previous && (
              <StoryLink article={previous}>
                <span><ArrowLeft size={14} /> Previous</span>
                {previous.headline}
              </StoryLink>
            )}
            {next && (
              <StoryLink article={next}>
                <span>Next <ArrowRight size={14} /></span>
                {next.headline}
              </StoryLink>
            )}
          </nav>
        )}
      </article>

      <section className="reader-related">
        <SectionHeading title="Related News" />
        {related.length ? (
          <StoryGrid stories={related.slice(0, 6)} />
        ) : (
          <FeedStatus loading={currentLoading} />
        )}
      </section>
    </NewsLayout>
  );
}

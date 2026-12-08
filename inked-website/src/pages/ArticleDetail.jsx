import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { FeedStatus, NewsLayout, SectionHeading, StoryGrid } from '../components/NewsLayout';
import { StoryActions, StoryImage, StoryLink, StoryMeta } from '../components/StoryCard';
import { categoryId, categoryLabel, newsData, plainText, storyExcerpt, storyImages, storyKey, storyPath, useNews } from '../editorial/news';
import { useReader } from '../editorial/reader';
import { mainApiClient } from '../lib/axios';
import { setPageMetadata } from '../components/PageMetadata';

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

function shortStorySummary(article, paragraphs) {
  if (!article) return '';
  const excerpt = storyExcerpt({ summary: article.summary, description: article.description });
  const clean = value => (value || '').replace(/\s*(?:\[\s*\.{3}\s*\]|…|\.{3})\s*$/, '').trim();
  const source = [excerpt, ...paragraphs].map(clean).find(text =>
    text && text !== article.headline && !/^posted by .+\bpoints?\b/i.test(text)
  );
  if (!source) return '';

  const sentences = source.match(/[^.!?]+[.!?]+(?=\s|$)|.+$/g) || [source];
  const words = sentences.slice(0, 2).join(' ').trim().split(/\s+/);
  return words.length > 52 ? words.slice(0, 52).join(' ') + '…' : words.join(' ');
}

function fullStoryParagraphs(article) {
  if (!article) return [];
  const wordsOf = value => (plainText(value).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);
  const summary = shortStorySummary(article, cleanArticleText(article));
  const previews = [article.headline, article.summary, article.description, summary].map(value => wordsOf(value).join(' '));
  const summaryWords = wordsOf(summary);
  for (const candidate of [article.detailed_description, article.content]) {
    const paragraphs = cleanArticleText({ detailed_description: candidate });
    const words = wordsOf(paragraphs.join(' '));
    const body = words.join(' ');
    if (words.length < 15 || previews.some(preview => preview && (preview.includes(body) ||
      (body.startsWith(preview + ' ') && words.length - preview.split(' ').length < 8)))) continue;

    if (!summaryWords.length || !body.startsWith(summaryWords.join(' ') + ' ')) return paragraphs;
    let remaining = summaryWords.length;
    return paragraphs.flatMap(paragraph => {
      if (!remaining) return [paragraph];
      const matches = [...paragraph.matchAll(/[\p{L}\p{N}]+/gu)];
      if (remaining >= matches.length) {
        remaining -= matches.length;
        return [];
      }
      const continuation = paragraph.slice(matches[remaining].index);
      remaining = 0;
      return [continuation];
    });
  }
  return [];
}

function ListenButton({ text }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const session = useRef(null);
  const speech = window.speechSynthesis;

  useEffect(() => () => {
    if (!session.current) return;
    session.current = null;
    speech?.cancel();
  }, [speech]);

  if (!speech || !window.SpeechSynthesisUtterance) return null;

  function toggle() {
    if (session.current) {
      session.current = null;
      speech.cancel();
      setPlaying(false);
      return;
    }
    const chunks = text.trim().replace(/\s+/g, ' ').match(/.{1,220}(?:\s|$)|\S+/g) || [];
    if (!chunks.length) return;
    const current = {};
    session.current = current;
    setPlaying(true);
    setFailed(false);

    function finish(error = false) {
      if (session.current !== current) return;
      session.current = null;
      setPlaying(false);
      setFailed(error);
    }

    function speak(index) {
      if (session.current !== current) return;
      if (index === chunks.length) {
        finish();
        return;
      }
      try {
        const utterance = new window.SpeechSynthesisUtterance(chunks[index]);
        utterance.onend = () => speak(index + 1);
        utterance.onerror = () => finish(true);
        speech.speak(utterance);
      } catch {
        finish(true);
      }
    }
    speak(0);
  }

  return (
    <>
      <button type="button" className="outline-button reader-full-story" onClick={toggle}>
        {playing ? <VolumeX size={16} /> : <Volume2 size={16} />} {playing ? 'Stop listening' : 'Listen'}
      </button>
      {failed && <span role="status" className="reader-audio-status">Audio couldn’t play. Try again.</span>}
    </>
  );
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
  const [attempt, setAttempt] = useState(0);
  const [fullStoryOpen, setFullStoryOpen] = useState(false);
  const [loadingStory, setLoadingStory] = useState(false);
  const [progress, setProgress] = useState(0);
  const { recordRead } = useReader();
  const marked = useRef(false);
  const { stories: current, loading: currentLoading } = useNews(article ? 'feed?limit=24' : null);
  const paragraphs = useMemo(() => cleanArticleText(article), [article]);
  const fullStory = useMemo(() => fullStoryParagraphs(article), [article]);
  const summary = shortStorySummary(article, paragraphs);
  const key = article && storyKey(article);

  useEffect(() => {
    if (article) setPageMetadata(article.headline, summary || article.headline, storyImages(article)[0], 'article');
  }, [article, summary]);

  useEffect(() => {
    if ((!title && !id) || (initialArticle && (!id || fullStoryParagraphs(initialArticle).length))) return;
    const request = new AbortController();
    const config = { signal: request.signal, timeout: 45000 };
    setLoadingStory(true);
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
        if (!request.signal.aborted) {
          setLoading(false);
          setLoadingStory(false);
        }
      }
    }
    resolve();
    return () => request.abort();
  }, [id, title, initialArticle, attempt]);

  useEffect(() => {
    if (key && !marked.current) {
      marked.current = true;
      recordRead(key);
    }
  }, [key, recordRead]);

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

  if (!article) {
    return (
      <NewsLayout>
        <header className="page-heading"><h1>Article</h1></header>
        <FeedStatus loading={loading} error={error} empty="This article could not be found." retry={error ? () => {
          setError(false);
          setLoading(true);
          setAttempt(value => value + 1);
        } : undefined} />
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
        <section className="reader-summary" aria-labelledby="reader-summary-heading">
          <h2 id="reader-summary-heading">{summary ? 'In brief' : 'From the headline'}</h2>
          <p>{summary || article.headline}</p>
          <div className="reader-story-actions">
            <button type="button" className="outline-button reader-full-story" aria-controls="full-story"
              aria-expanded={fullStoryOpen} onClick={() => setFullStoryOpen(open => !open)}>
              {fullStoryOpen ? 'Hide full story' : 'Read full story'}
            </button>
            <ListenButton text={[summary || article.headline, ...(fullStoryOpen ? fullStory : [])].join(' ')} />
          </div>
          {fullStoryOpen && (
            <div className="reader-full-content" id="full-story" aria-live="polite">
              {fullStory.length ? fullStory.map((paragraph, index) => <p key={index}>{paragraph}</p>)
                : <p>{loadingStory ? 'Loading the full story…' : 'The full text is unavailable for this story.'}</p>}
            </div>
          )}
        </section>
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

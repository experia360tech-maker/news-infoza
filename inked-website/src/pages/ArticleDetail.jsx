import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Volume2, VolumeX } from 'lucide-react';
import { ArticleDetailSkeleton, FeedStatus, NewsLayout, SectionHeading, StoryGrid } from '../components/NewsLayout';
import { StoryActions, StoryImage, StoryLink, StoryMeta } from '../components/StoryCard';
import { categoryId, categoryLabel, newsData, plainText, readMinutes, storyExcerpt, storyImages, storyKey, storyPath, useNews } from '../editorial/news';
import { useReader } from '../editorial/reader';
import { mainApiClient } from '../lib/axios';
import { setPageMetadata } from '../components/PageMetadata';

function cleanArticleText(article) {
  if (!article) return [];

  const candidates = [
    article.detailed_description,
    article.content,
    article.description,
    article.summary,
  ].filter(text => typeof text === 'string' && text.trim().length > 0);

  if (!candidates.length) return [];

  let rawText = candidates[0];
  for (const candidate of candidates) {
    if (plainText(candidate).length > plainText(rawText).length) {
      rawText = candidate;
    }
  }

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

function cleanLeadDeck(article, paragraphs) {
  if (!article) return '';
  const excerpt = storyExcerpt({ summary: article.summary, description: article.description });
  const clean = value => (value || '').replace(/\s*(?:\[\s*\.{3}\s*\]|…|\.{3})\s*$/, '').trim();
  const source = [excerpt, paragraphs[0]].map(clean).find(
    text => text && text !== article.headline && !/^posted by .+\bpoints?\b/i.test(text)
  );
  if (!source) return '';
  const sentences = source.match(/[^.!?]+[.!?]+(?=\s|$)/g);
  if (sentences && sentences.length > 0) {
    const two = sentences.slice(0, 2).join(' ').trim();
    return two.length <= 260 ? two : sentences[0].trim();
  }
  return source;
}

function ListenButton({ text }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const session = useRef(null);
  const speech = typeof window !== 'undefined' ? window.speechSynthesis : null;

  useEffect(() => () => {
    if (!session.current) return;
    session.current = null;
    speech?.cancel();
  }, [speech]);

  if (!speech || typeof window.SpeechSynthesisUtterance === 'undefined') return null;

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
      <button type="button" className="reader-listen-btn" onClick={toggle} aria-pressed={playing}>
        {playing ? <VolumeX size={15} /> : <Volume2 size={15} />}
        <span>{playing ? 'Stop audio' : 'Listen'}</span>
      </button>
      {failed && <span role="status" className="reader-audio-status">Audio unavailable.</span>}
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
  const [loadingStory, setLoadingStory] = useState(false);
  const [size, setSize] = useState('regular');
  const [progress, setProgress] = useState(0);
  const { recordRead } = useReader();
  const marked = useRef(false);
  const { stories: current, loading: currentLoading } = useNews(article ? 'feed?limit=24' : null);

  const paragraphs = useMemo(() => cleanArticleText(article), [article]);
  const deck = useMemo(() => cleanLeadDeck(article, paragraphs), [article, paragraphs]);
  const key = article && storyKey(article);

  useEffect(() => {
    if (article) setPageMetadata(article.headline, deck || article.headline, storyImages(article)[0], 'article');
  }, [article, deck]);

  useEffect(() => {
    const hasRichBody = initialArticle?.detailed_description && initialArticle.detailed_description.trim().length > 240;
    if ((!title && !id) || (initialArticle && (!id || hasRichBody))) return;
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
        if (!initialArticle) {
          const stories = await newsData('feed?limit=80', config);
          const normalized = title?.trim().toLowerCase();
          setArticle(
            stories.find(story => story.headline?.trim().toLowerCase() === normalized) ||
              (normalized && stories.find(story => story.headline?.toLowerCase().includes(normalized.slice(0, 30))))
          );
        }
      } catch {
        if (!request.signal.aborted && !initialArticle) setError(true);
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
        {loading ? (
          <ArticleDetailSkeleton />
        ) : (
          <>
            <header className="page-heading"><h1>Article</h1></header>
            <FeedStatus
              loading={false}
              error={error}
              empty="This article could not be found."
              retry={error ? () => {
                setError(false);
                setLoading(true);
                setAttempt(value => value + 1);
              } : undefined}
            />
            <Link className="text-link" to="/latest">Browse latest news <ArrowRight size={15} /></Link>
          </>
        )}
      </NewsLayout>
    );
  }

  const latest = current.filter(story => storyKey(story) !== key);
  const related = [
    ...latest.filter(story => categoryLabel(story) === categoryLabel(article)),
    ...latest.filter(story => categoryLabel(story) !== categoryLabel(article)),
  ];
  const sidebarStories = related.slice(0, 5);
  const index = current.findIndex(story => storyKey(story) === key);
  const previous = index > 0 ? current[index - 1] : index === -1 ? latest[0] : null;
  const next = index >= 0 ? current[index + 1] : latest[1];
  const minutes = Math.max(1, Math.ceil(paragraphs.join(' ').split(/\s+/).length / 200));
  const articleUrl = new URL(storyPath(article), window.location.origin).href;
  const catId = categoryId(article);

  // Only trim the deck from bodyParagraphs if there are additional paragraphs beyond it
  const bodyParagraphs =
    deck && paragraphs.length > 1 && paragraphs[0].trim().startsWith(deck.trim())
      ? paragraphs.slice(1)
      : paragraphs;

  const extraImages = storyImages(article).slice(1);

  return (
    <NewsLayout className="article-layout">
      <div className="reading-progress-track" aria-hidden="true">
        <div className="reading-progress-bar" style={{ width: progress + '%' }} />
      </div>

      <div className="reader-layout-grid">
        <article className="reader-main-card">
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

            {deck && <p className="reader-deck">{deck}</p>}

            <div className="reader-byline">
              <StoryMeta article={article} minutes={minutes} />
              <div className="reader-share">
                <ListenButton text={[article.headline, deck, ...bodyParagraphs].filter(Boolean).join(' ')} />
                <StoryActions article={article} />
                <a
                  className="reader-share-link"
                  href={'mailto:?subject=' + encodeURIComponent(article.headline) + '&body=' + encodeURIComponent(articleUrl)}
                >
                  Email
                </a>
                <a
                  className="reader-share-link"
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

          <div className="reader-toolbar">
            <span className="reader-toolbar-label">Full Story</span>
            <div className="reader-size-group" role="group" aria-label="Text size">
              {[['small', 'A−'], ['regular', 'A'], ['large', 'A+']].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-label={value + ' text'}
                  aria-pressed={size === value}
                  onClick={() => setSize(value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className={'reader-prose reader-' + size}>
            {loadingStory && bodyParagraphs.length <= 1 && (
              <div className="reader-loading-lines" role="status" aria-label="Loading complete story">
                <div className="skeleton-block" />
                <div className="skeleton-block" />
                <div className="skeleton-block short" />
              </div>
            )}
            {bodyParagraphs.length > 0 ? (
              bodyParagraphs.map((paragraph, i) => <p key={i}>{paragraph}</p>)
            ) : (
              !loadingStory && <p>{deck || article.headline}</p>
            )}
          </div>

          {extraImages.length > 0 && (
            <div className="reader-extra-images">
              {extraImages.map((src, i) => (
                <figure className="reader-inline-figure" key={src + i}>
                  <img src={src} alt={article.image_alt || ''} loading="lazy" />
                </figure>
              ))}
            </div>
          )}

          {article.source && (
            <div className="reader-attribution">
              <span>Published by <strong>{article.source}</strong></span>
              {article.date && <span>{article.date}</span>}
            </div>
          )}

          {(previous || next) && (
            <nav className="reader-neighbors" aria-label="Adjacent articles">
              {previous && (
                <StoryLink article={previous}>
                  <span><ArrowLeft size={14} /> Previous Story</span>
                  {previous.headline}
                </StoryLink>
              )}
              {next && (
                <StoryLink article={next}>
                  <span>Next Story <ArrowRight size={14} /></span>
                  {next.headline}
                </StoryLink>
              )}
            </nav>
          )}
        </article>

        <aside className="reader-sidebar" aria-labelledby="up-next-heading">
          <div className="reader-sidebar-card">
            <div className="reader-sidebar-head">
              <h2 id="up-next-heading">Up Next</h2>
              <Link to="/latest">View all</Link>
            </div>
            {sidebarStories.length > 0 ? (
              <ul className="reader-sidebar-list">
                {sidebarStories.map(item => {
                  const itemCat = categoryId(item);
                  return (
                    <li className="reader-sidebar-item" key={storyKey(item)}>
                      <StoryLink className="reader-sidebar-thumb" article={item} aria-label={item.headline}>
                        <StoryImage article={item} />
                      </StoryLink>
                      <div className="reader-sidebar-copy">
                        <div className="reader-sidebar-meta">
                          {itemCat ? (
                            <Link to={'/category/' + itemCat}>{categoryLabel(item)}</Link>
                          ) : (
                            <span>{categoryLabel(item)}</span>
                          )}
                          <span>· {readMinutes(item)} min</span>
                        </div>
                        <h3>
                          <StoryLink article={item}>{item.headline}</StoryLink>
                        </h3>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <FeedStatus loading={currentLoading} />
            )}
          </div>
        </aside>
      </div>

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

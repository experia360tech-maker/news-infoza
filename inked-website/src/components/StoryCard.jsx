import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Check, ImageOff, Share2 } from 'lucide-react';
import { categoryLabel, readMinutes, storyExcerpt, storyKey, storyPath } from '../editorial/news';
import { useReader } from '../editorial/reader';

export function StoryLink({ article, children, ...props }) {
  return <Link to={storyPath(article)} state={{ article }} {...props}>{children}</Link>;
}

export function StoryImage({ article, eager, onImageError }) {
  const [failed, setFailed] = useState(null);
  const image = article.image_link;
  return <span className="story-image">
    {image && image !== failed
      ? <img src={image} alt={article.image_alt || ''} loading={eager ? 'eager' : 'lazy'} onError={() => { setFailed(image); onImageError?.(image); }} />
      : <span aria-label="Photo unavailable" role="img"><ImageOff size={22} /></span>}
  </span>;
}

export function StoryMeta({ article, minutes = readMinutes(article) }) {
  const author = typeof article.author === 'string' ? article.author : article.author?.name;
  return <div className="story-meta">
    {(author || article.source) && <span>{author || article.source}</span>}
    {(article.date || article.time) && <span>{[article.date, article.time].filter(Boolean).join(' · ')}</span>}
    <span>{minutes} min read</span>
  </div>;
}

export function StoryActions({ article }) {
  const { bookmarks, toggleBookmark } = useReader();
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const saved = bookmarks.some(item => storyKey(item) === storyKey(article));

  async function bookmark() {
    setSaving(true);
    setStatus('');
    try {
      await toggleBookmark(article);
    } catch {
      setStatus('Could not update bookmark.');
    } finally {
      setSaving(false);
    }
  }

  async function share() {
    const url = new URL(storyPath(article), window.location.origin).href;
    try {
      if (navigator.share) await navigator.share({ title: article.headline, url });
      else {
        await navigator.clipboard.writeText(url);
        setStatus('Link copied');
      }
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('Could not share this story.');
    }
  }

  return <div className="story-actions">
    <button type="button" className="icon-button" onClick={bookmark} disabled={saving} aria-pressed={saved}
      aria-label={saved ? 'Remove bookmark' : 'Bookmark story'} title={saved ? 'Remove bookmark' : 'Bookmark story'}>
      <Bookmark key={String(saved)} className={saved ? "bookmark-saved" : undefined} size={17} fill={saved ? 'currentColor' : 'none'} />
    </button>
    <button type="button" className="icon-button" onClick={share} aria-label="Share story" title="Share story">
      {status === 'Link copied' ? <Check size={17} /> : <Share2 size={17} />}
    </button>
    {status && <small role="status">{status}</small>}
  </div>;
}

export default function StoryCard({ article, variant = 'standard', rank, heading: Heading = 'h3', onImageError }) {
  const excerpt = storyExcerpt(article);
  return <article className={'story-card story-' + variant}>
    {rank != null && <span className="story-rank" aria-hidden="true">{String(rank).padStart(2, '0')}</span>}
    {variant !== 'compact' && <StoryLink article={article} aria-label={article.headline}>
      <StoryImage article={article} eager={variant === 'lead' || variant === 'feature'} onImageError={onImageError} />
    </StoryLink>}
    <div className="story-copy">
      <p className="eyebrow">{categoryLabel(article)}</p>
      <Heading><StoryLink article={article}>{article.headline}</StoryLink></Heading>
      {excerpt && variant !== 'compact' && <p className="story-excerpt">{excerpt}</p>}
      <StoryMeta article={article} />
      <StoryActions article={article} />
    </div>
  </article>;
}

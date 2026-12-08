import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bookmark, Check, Newspaper, Share2 } from 'lucide-react';
import { categoryId, categoryLabel, readMinutes, storyExcerpt, storyKey, storyPath } from '../editorial/news';
import { cardVariants } from '../editorial/motion';
import { useReader } from '../editorial/reader';

export function StoryLink({ article, children, ...props }) {
  return <Link to={storyPath(article)} state={{ article }} {...props}>{children}</Link>;
}

export function StoryImage({ article, eager, onImageError }) {
  const [failed, setFailed] = useState(null);
  const image = article.image_link;
  const fallbackLabel = article.source || categoryLabel(article) || 'Infroza';
  return (
    <span className="story-image">
      {image && image !== failed ? (
        <img
          src={image}
          alt={article.image_alt || ''}
          loading={eager ? 'eager' : 'lazy'}
          onError={() => {
            setFailed(image);
            onImageError?.(image);
          }}
        />
      ) : (
        <span className="story-image-fallback" aria-label="Photo unavailable" role="img">
          <Newspaper size={20} strokeWidth={1.6} />
          <span>{fallbackLabel}</span>
        </span>
      )}
    </span>
  );
}

export function StoryMeta({ article, minutes = readMinutes(article), showSource = true }) {
  const author = typeof article.author === 'string' ? article.author : article.author?.name;
  return (
    <div className="story-meta">
      {showSource && (author || article.source) && <span>{author || article.source}</span>}
      {(article.date || article.time) && <span>{[article.date, article.time].filter(Boolean).join(' · ')}</span>}
      <span>{minutes} min read</span>
    </div>
  );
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
      setStatus('Failed');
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
        setStatus('Copied');
        setTimeout(() => setStatus(''), 2000);
      }
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('Error');
    }
  }

  return (
    <div className="story-actions">
      <motion.button
        type="button"
        className="icon-button"
        onClick={bookmark}
        disabled={saving}
        aria-pressed={saved}
        aria-label={saved ? 'Remove bookmark' : 'Bookmark story'}
        title={saved ? 'Remove bookmark' : 'Bookmark story'}
        whileTap={{ scale: 0.82 }}
        transition={{ type: 'spring', stiffness: 500, damping: 24 }}
      >
        <Bookmark
          key={String(saved)}
          className={saved ? 'bookmark-saved' : undefined}
          size={16}
          fill={saved ? 'currentColor' : 'none'}
        />
      </motion.button>
      <motion.button
        type="button"
        className="icon-button"
        onClick={share}
        aria-label="Share story"
        title="Share story"
        whileTap={{ scale: 0.85 }}
      >
        {status === 'Copied' ? <Check size={16} /> : <Share2 size={16} />}
      </motion.button>
      {status && <small role="status">{status}</small>}
    </div>
  );
}

export default function StoryCard({ article, variant = 'standard', rank, heading: Heading = 'h3', onImageError }) {
  const label = categoryLabel(article);
  const catId = categoryId(article);
  const excerpt = storyExcerpt(article);

  return (
    <motion.article
      className={'story-card story-' + variant}
      variants={cardVariants}
    >
      {rank != null && <span className="story-rank" aria-hidden="true">{String(rank).padStart(2, '0')}</span>}
      {variant !== 'compact' && (
        <StoryLink article={article} aria-label={article.headline}>
          <StoryImage article={article} eager={variant === 'feature'} onImageError={onImageError} />
        </StoryLink>
      )}
      <div className="story-copy">
        <div className="story-card-kicker">
          {catId ? (
            <Link className="eyebrow" to={'/category/' + catId}>{label}</Link>
          ) : (
            <span className="eyebrow">{label}</span>
          )}
        </div>
        <Heading><StoryLink article={article}>{article.headline}</StoryLink></Heading>
        {excerpt && variant !== 'compact' && <p className="story-excerpt">{excerpt}</p>}
        <div className="story-card-bottom">
          <StoryMeta article={article} />
          <StoryActions article={article} />
        </div>
      </div>
    </motion.article>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bookmark, Check, Share2 } from 'lucide-react';
import { categoryId, categoryLabel, readMinutes, storyExcerpt, storyImages, storyKey, storyPath } from '../editorial/news';
import { cardVariants } from '../editorial/motion';
import { useReader } from '../editorial/reader';

export function StoryLink({ article, children, ...props }) {
  return <Link to={storyPath(article)} state={{ article }} {...props}>{children}</Link>;
}

export function StoryImage({ article, eager, onImageError }) {
  const [failed, setFailed] = useState([]);
  const [loadedUrl, setLoadedUrl] = useState('');
  const image = storyImages(article).find(url => !failed.includes(url));
  if (!image) return null;
  const loaded = loadedUrl === image;
  return (
    <span className="story-image">
      <img
        ref={node => {
          if (node && node.complete && node.naturalWidth > 0 && !loaded) {
            setLoadedUrl(image);
          }
        }}
        src={image}
        alt=""
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className={loaded ? 'is-loaded' : undefined}
        onLoad={() => setLoadedUrl(image)}
        onError={() => {
          setFailed(previous => [...previous, image]);
          onImageError?.(image);
        }}
      />
    </span>
  );
}

const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const relativeDate = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function StoryMeta({ article, minutes, showSource = true, compact = false, relative = false }) {
  const author = typeof article.author === 'string' ? article.author : article.author?.name;
  const fullDate = [article.date, article.time].filter(Boolean).join(' · ');
  const date = (compact || relative) && article.date ? new Date(article.date) : null;
  let published = fullDate;
  if (date && Number.isFinite(date.getTime())) {
    const day = 86400000;
    const daysAgo = Math.floor(Date.now() / day) - Math.floor(date.getTime() / day);
    published = daysAgo >= 0 && daysAgo < 7 ? relativeDate.format(-daysAgo, 'day') : shortDate.format(date);
  }
  return (
    <div className="story-meta">
      {showSource && (author || article.source) && <span>{author || article.source}</span>}
      {published && <span title={fullDate}>{published}</span>}
      {!compact && <span>{minutes ?? readMinutes(article)} min read</span>}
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

export default function StoryCard({ article, variant = 'standard', rank, heading: Heading = 'h3', onImageError, compactMeta = false }) {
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
          <StoryMeta article={article} compact={compactMeta} relative />
          <StoryActions article={article} />
        </div>
      </div>
    </motion.article>
  );
}

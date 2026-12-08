import { useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { categoryLabel, storyKey, useNews } from '../editorial/news';
import { StoryLink } from './StoryCard';

export default function JustInTicker() {
  const { stories, loading } = useNews('feed?limit=12');
  const [paused, setPaused] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const items = stories.slice(0, 10);
  if (!items.length && !loading) return null;

  const duration = Math.max(32, items.length * 6.5) + 's';

  return (
    <section className="just-in-bar" aria-label="Just in news">
      <div className="edition-width just-in-inner">
        <div className="just-in-label">
          <span className="just-in-dot" aria-hidden="true" />
          <span>Just In</span>
        </div>
        {loading && !items.length ? (
          <div className="just-in-skeleton skeleton-block" aria-label="Loading headlines" role="status" />
        ) : (
          <>
            <div className={'just-in-viewport' + (paused ? ' is-paused' : '')}>
              <div className="just-in-track" style={{ '--ticker-duration': duration }}>
                {[0, 1].map(copy => (
                  <ul className="just-in-list" key={copy} aria-hidden={copy === 1 || undefined}>
                    {items.map(article => (
                      <li className="just-in-item" key={copy + '-' + storyKey(article)}>
                        <span className="just-in-tag">{article.source || categoryLabel(article)}</span>
                        <StoryLink article={article} tabIndex={copy === 1 ? -1 : undefined}>
                          {article.headline}
                        </StoryLink>
                        <span className="just-in-sep" aria-hidden="true">•</span>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            </div>
            <button
              type="button"
              className="icon-button just-in-toggle"
              onClick={() => setPaused(p => !p)}
              aria-label={paused ? 'Play Just In ticker' : 'Pause Just In ticker'}
              title={paused ? 'Play ticker' : 'Pause ticker'}
            >
              {paused ? <Play size={13} /> : <Pause size={13} />}
            </button>
          </>
        )}
      </div>
    </section>
  );
}

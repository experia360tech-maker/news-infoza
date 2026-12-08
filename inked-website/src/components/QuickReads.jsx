import { useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight, Clock3, X, Zap } from 'lucide-react';
import { categoryLabel, readMinutes, storyExcerpt, storyImages, storyKey } from '../editorial/news';
import { StoryActions, StoryImage, StoryLink, StoryMeta } from './StoryCard';

export default function QuickReads({ stories }) {
  const rail = useRef(null);
  const dialog = useRef(null);
  const [active, setActive] = useState(null);

  function move(direction) {
    const strip = rail.current;
    const card = strip.querySelector('li');
    if (!card) return;
    const gap = Number.parseFloat(getComputedStyle(strip).columnGap) || 0;
    strip.scrollBy({ left: direction * (card.getBoundingClientRect().width + gap) });
  }

  function preview(article) {
    setActive(article);
    dialog.current.showModal();
  }

  return (
    <section className="quick-reads" aria-labelledby="quick-reads-heading">
      <div className="quick-heading">
        <div className="quick-heading-title">
          <h2 id="quick-reads-heading"><Zap size={22} aria-hidden="true" /> Quick reads</h2>
          <p>Stories you can finish in 5 minutes or less</p>
        </div>
        <div className="quick-controls">
          <button
            type="button"
            className="icon-button"
            aria-label="Previous quick reads"
            onClick={() => move(-1)}
          >
            <ChevronLeft size={19} />
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label="Next quick reads"
            onClick={() => move(1)}
          >
            <ChevronRight size={19} />
          </button>
        </div>
      </div>
      <ul ref={rail} className="quick-rail" aria-label="Stories to read in a few minutes">
        {stories.map(article => (
          <li key={storyKey(article)}>
            <button type="button" className="quick-card" onClick={() => preview(article)}>
              <StoryImage article={article} />
              <span className="quick-card-copy">
                <span className="quick-card-meta">
                  <span>{categoryLabel(article)}</span>
                  <span><Clock3 size={12} /> {readMinutes(article)} min</span>
                </span>
                <strong>{article.headline}</strong>
                <span className="quick-card-link">Preview <ArrowUpRight size={14} /></span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <dialog ref={dialog} className="quick-dialog" aria-labelledby="quick-preview-title" onClose={() => setActive(null)}>
        <div className="quick-dialog-top">
          <span className="eyebrow">{active ? categoryLabel(active) : 'Quick read'}</span>
          <button type="button" className="icon-button" aria-label="Close preview" onClick={() => dialog.current.close()}>
            <X size={19} />
          </button>
        </div>
        <h2 id="quick-preview-title">{active?.headline || 'Story preview'}</h2>
        {active && (
          <>
            <StoryMeta article={active} />
            {storyImages(active).length > 0 && (
              <div className="quick-dialog-image">
                <StoryImage article={active} eager />
              </div>
            )}
            {storyExcerpt(active) && <p className="quick-excerpt">{storyExcerpt(active)}</p>}
            <div className="quick-dialog-actions">
              <StoryLink className="ink-button" article={active}>
                Read full story <ArrowUpRight size={16} />
              </StoryLink>
              <StoryActions article={active} />
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}

import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import Masthead from './Masthead';
import Footer from './Footer';
import StoryCard from './StoryCard';
import { storyKey } from '../editorial/news';

export function NewsLayout({ children, className = '' }) {
  return <div className={'news-layout ' + className}>
    <Masthead />
    <main id="main-content" className="edition-width">{children}</main>
    <Footer />
  </div>;
}

export function SectionHeading({ title, to, linkText = 'View all' }) {
  return <div className="section-heading">
    <h2>{title}</h2>
    {to && <Link to={to}>{linkText} <ArrowUpRight size={15} /></Link>}
  </div>;
}

export function StoryGrid({ stories }) {
  return <div className="story-grid">
    {stories.map(article => <StoryCard key={storyKey(article)} article={article} />)}
  </div>;
}

export function FeedStatus({ loading, error, retry, empty = 'No stories available.' }) {
  if (loading) return <div className="feed-loading" role="status">Loading stories…</div>;
  return <div className="feed-status">
    <p role={error ? 'alert' : undefined}>{error ? 'Stories are temporarily unavailable.' : empty}</p>
    {retry && <button type="button" className="outline-button" onClick={retry}>Try again</button>}
  </div>;
}

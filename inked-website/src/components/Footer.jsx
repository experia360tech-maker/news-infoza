import { Link } from 'react-router-dom';
import { Wordmark } from './Masthead';

const footerCategories = [
  ['technology', 'Technology'],
  ['business', 'Business'],
  ['politics', 'Politics'],
  ['sports', 'Sports'],
  ['entertainment', 'Entertainment'],
  ['lifestyle', 'Lifestyle'],
];

export default function Footer() {
  return (
    <footer className="editorial-footer">
      <div className="edition-width">
        <div className="footer-grid">
          <div>
            <Link to="/" aria-label="Infroza home"><Wordmark /></Link>
            <p>Visual journalism and curated news from trusted publishers around the world.</p>
          </div>
          <nav aria-label="News sections">
            <h2>Categories</h2>
            {footerCategories.map(([id, label]) => (
              <Link key={id} to={'/category/' + id}>{label}</Link>
            ))}
          </nav>
          <nav aria-label="About Infroza">
            <h2>Infroza</h2>
            <Link to="/about">About us</Link>
            <Link to="/contact">Contact us</Link>
            <Link to="/how-it-works">How it works</Link>
            <Link to="/writers">For writers</Link>
            <Link to="/blog">Blog</Link>
            <Link to="/legal/takedown">Takedown requests</Link>
          </nav>
        </div>
        <div className="footer-legal">
          <span>© {new Date().getFullYear()} Infroza</span>
          <Link to="/legal/terms">Terms</Link>
          <Link to="/legal/privacy">Privacy</Link>
          <Link to="/legal/content-policy">Editorial policy</Link>
          <span>Third-party stories are credited and linked to their original publishers.</span>
        </div>
      </div>
    </footer>
  );
}

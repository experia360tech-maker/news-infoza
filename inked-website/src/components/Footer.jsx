import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail } from 'lucide-react';
import { mainApiClient } from '../lib/axios';
import { categories } from '../editorial/news';
import { Wordmark } from './Masthead';

function Newsletter() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');

  async function subscribe(event) {
    event.preventDefault();
    setStatus('sending');
    try {
      const { data } = await mainApiClient.post('/api/waitlist', { email: email.trim(), role: 'reader' });
      if (!data.success) throw new Error(data.error);
      setStatus('success');
      setEmail('');
    } catch {
      setStatus('error');
    }
  }

  return <section className="newsletter" id="newsletter" aria-labelledby="newsletter-title">
    <div className="edition-width newsletter-inner">
      <div>
        <p className="eyebrow"><Mail size={15} /> Newsletter</p>
        <h2 id="newsletter-title">The Inked Briefing</h2>
        <p>Join the waitlist for news and analysis from Inked News.</p>
      </div>
      <div>
        <form onSubmit={subscribe}>
          <input type="email" aria-label="Email address" placeholder="Your email address" autoComplete="email"
            required value={email} onChange={event => setEmail(event.target.value)} />
          <button type="submit" className="ink-button" disabled={status === 'sending'}>
            {status === 'sending' ? 'Joining…' : 'Join waitlist'} <ArrowRight size={16} />
          </button>
        </form>
        {status === 'success' && <p role="status">You’re on the waitlist.</p>}
        {status === 'error' && <p role="alert">Couldn’t join the waitlist. Please try again.</p>}
      </div>
    </div>
  </section>;
}

export default function Footer() {
  return <>
    <Newsletter />
    <footer className="editorial-footer">
      <div className="edition-width">
        <div className="footer-grid">
          <div><Link to="/" aria-label="Inked News home"><Wordmark /></Link>
            <p>News and analysis from publishers around the world.</p>
          </div>
          <nav aria-label="News sections">
            <h2>Sections</h2>
            {categories.map(([id, label]) => <Link key={id} to={'/category/' + id}>{label}</Link>)}
          </nav>
          <nav aria-label="About Inked News">
            <h2>Inked News</h2>
            <Link to="/about">About us</Link><Link to="/contact">Contact us</Link>
            <Link to="/how-it-works">How it works</Link><Link to="/writers">For writers</Link>
            <Link to="/blog">Blog</Link><Link to="/legal/takedown">Takedown requests</Link>
          </nav>
        </div>
        <div className="footer-legal">
          <span>© {new Date().getFullYear()} Inked News</span>
          <Link to="/legal/terms">Terms</Link><Link to="/legal/privacy">Privacy</Link>
          <Link to="/legal/content-policy">Editorial policy</Link>
        </div>
      </div>
    </footer>
  </>;
}

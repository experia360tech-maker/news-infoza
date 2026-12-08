import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Mail } from 'lucide-react';
import { NewsLayout, StoryGrid } from '../components/NewsLayout';
import { categories } from '../editorial/news';
import { useReader } from '../editorial/reader';
import { mainApiClient } from '../lib/axios';

export function AuthPage({ register = false }) {
  const { user, updateReader } = useReader();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = register ? 'Create your account' : 'Sign in';

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const { data } = await mainApiClient.post('/api/auth/' + (register ? 'register' : 'login'), fields);
      if (!data.success || !data.data?.id) throw new Error(data.error);
      updateReader(data.data);
      navigate('/profile', { replace: true });
    } catch (failure) {
      setError(failure.response?.data?.error || 'Could not continue. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return <NewsLayout>
    <div className="account-panel">
      <p className="eyebrow">Reader account</p>
      <h1>{title}</h1>
      {user ? <Link className="text-link" to="/profile">Go to your profile <ArrowRight size={16} /></Link> : <>
        <form className="account-form" onSubmit={submit}>
          {register && <label>Name<input name="name" autoComplete="name" required maxLength={100} /></label>}
          <label>Email<input name="email" type="email" autoComplete="email" required /></label>
          <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'}
            required minLength={register ? 6 : undefined} /></label>
          {error && <p role="alert" className="form-error">{error}</p>}
          <button className="ink-button" disabled={busy}>{busy ? 'Please wait…' : title} <ArrowRight size={16} /></button>
        </form>
        <p>{register ? 'Already a reader? ' : 'New to Inked News? '}
          <Link className="text-link" to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </>}
    </div>
  </NewsLayout>;
}

export function ProfilePage() {
  const { user, updateReader, bookmarks } = useReader();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const topics = selected ?? user?.preferredTopics ?? [];

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setStatus('');
    try {
      const { data } = await mainApiClient.put('/api/user/topics', { userId: user.id, topics });
      if (!data.success) throw new Error(data.error);
      updateReader(current => current?.id === user.id ? { ...current, preferredTopics: data.preferredTopics } : current);
      setSelected(null);
      setStatus('Topics saved.');
    } catch {
      setStatus('Could not save your topics.');
    } finally {
      setBusy(false);
    }
  }

  return <NewsLayout>
    <header className="page-heading"><p className="eyebrow">Reader account</p><h1>Your profile</h1></header>
    <section className="profile-panel">
      {user ? <>
        <div className="profile-identity">
          {user.avatar && <img src={user.avatar} alt="" width="56" height="56" referrerPolicy="no-referrer" />}
          <div><h2>{user.name}</h2><p>{user.email}</p></div>
        </div>
        <Link className="text-link" to="/bookmarks">Saved stories ({bookmarks.length}) <ArrowRight size={16} /></Link>
        <form className="account-form" onSubmit={save}>
          <fieldset>
            <legend>Followed topics</legend>
            <p>Choose topics for your recommendations.</p>
            <div className="topic-list">{categories.map(([id, label]) => {
              const active = topics.some(topic => topic.toLowerCase() === id);
              return <label key={id}>
                <input type="checkbox" checked={active} onChange={() => setSelected(
                  active ? topics.filter(topic => topic.toLowerCase() !== id) : [...topics, label]
                )} /> {label}
              </label>;
            })}</div>
          </fieldset>
          <div className="profile-actions">
            <button className="ink-button" disabled={busy}>{busy ? 'Saving…' : 'Save topics'}</button>
            <button type="button" className="outline-button" disabled={busy}
              onClick={() => { updateReader(null); navigate('/login'); }}>Sign out</button>
          </div>
          {status && <p role="status">{status}</p>}
        </form>
      </> : <><p>Sign in to manage your account and followed topics.</p><Link className="ink-button" to="/login">Sign in</Link></>}
    </section>
  </NewsLayout>;
}

export function BookmarksPage() {
  const { user, bookmarks } = useReader();
  return <NewsLayout>
    <header className="page-heading">
      <p className="eyebrow">Reading list</p><h1>Bookmarks</h1>
      {!user && <p>These bookmarks are saved on this device.</p>}
    </header>
    <section className="feed-page">{bookmarks.length ? <StoryGrid stories={bookmarks} /> : <>
      <p>You haven’t saved any stories yet.</p>
      <Link className="text-link" to="/latest">Browse latest news <ArrowRight size={15} /></Link>
    </>}</section>
  </NewsLayout>;
}

export function ContactPage() {
  return <NewsLayout>
    <header className="page-heading"><p className="eyebrow">Inked News</p><h1>Contact us</h1><p>Reach the team that handles your request.</p></header>
    <div className="contact-grid">
      <section><h2>Editorial inquiries</h2><p>For questions about editorial standards or moderation.</p>
        <a className="text-link" href="mailto:moderation@newsontip.app"><Mail size={16} /> Email the editorial team</a></section>
      <section><h2>Privacy and accounts</h2><p>For personal data requests and privacy questions.</p>
        <a className="text-link" href="mailto:privacy@newsontip.app"><Mail size={16} /> Email the privacy team</a></section>
      <section><h2>Takedown requests</h2><p>Use the existing request form to report content.</p>
        <Link className="text-link" to="/legal/takedown">Open request form <ArrowRight size={16} /></Link></section>
    </div>
  </NewsLayout>;
}

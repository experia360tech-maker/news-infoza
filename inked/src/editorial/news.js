export const sections = [
  ['home', 'Home'], ['latest', 'Latest'], ['trending', 'Trending'],
  ['technology', 'Technology'], ['business', 'Business'], ['sports', 'Sports'],
  ['entertainment', 'Entertainment'], ['world', 'World'], ['space', 'Space'],
  ['health', 'Health'], ['lifestyle', 'Lifestyle'],
];

export const articleKey = article => article?.link || article?._id || article?.headline;

const sectionSources = {
  world: ['the guardian', 'the new york times', 'worldnews', 'bbc', 'bbc news - middle east', 'latimes', 'the hindu'],
  technology: ['hacker news', 'techcrunch', 'arstechnica', 'digitaltrends', 'polygon'],
  business: ['americanbankingnews', 'business line', 'cnbc', 'seeking alpha', 'actionforex', 'mainstreet', 'reuters', 'economic times', 'financial express'],
  space: ['spacenews', 'nasa', 'esa', 'nasaspaceflight', 'spaceflight now', 'european spaceflight', 'spacepolicyonline.com', 'space scout'],
  sports: ['sporting news', 'dk pittsburgh sports news', 'the independent - sports', 'yahoo sports', 'complete sports nigeria', 'essentially sports'],
  entertainment: ['dailymail', 'metro', 'mail', 'entertainment'],
  health: ['news-medical', 'medical xpress', 'health matters'],
  lifestyle: ['lifestyle'],
};

export function articleSection(article) {
  const raw = article.category?.trim().toLowerCase();
  const source = article.source?.trim().toLowerCase();
  return sections.slice(3).find(([key, label]) =>
    raw === key || raw === label.toLowerCase()
  ) || sections.find(([key]) => sectionSources[key]?.includes(source));
}

export function safeArticleUrl(value, base) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, base);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function articleImages(article) {
  const urls = [article.image_link, ...(Array.isArray(article.image_links) ? article.image_links : [])];
  for (const text of [article.description, article.detailed_description]) {
    if (!text) continue;
    for (const [, url] of text.matchAll(/<img\b[^>]*?\s(?:src|data-src)=["']([^"']+)["']/gi)) {
      urls.push(url.replace(/&amp;/g, '&'));
    }
  }
  return [...new Set(urls.map(url => safeArticleUrl(url, article.link)).filter(Boolean))];
}

function cleanText(value) {
  return typeof value === 'string' ? value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|amp|quot|apos|#39|#8217|#8220|#8221);/g, entity =>
      ({ '&nbsp;': ' ', '&amp;': '&', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&#8217;': '’', '&#8220;': '“', '&#8221;': '”' })[entity])
    .replace(/\[\s*(?:\.{3}|\+?\d+\s+chars?)\s*\]/gi, '')
    .replace(/\s+/g, ' ').trim() : '';
}

export function articleSummary(article) {
  const candidates = [article.summary, article.description, article.detailed_description, article.content];
  const source = candidates.map(cleanText).find(text =>
    text && text.toLowerCase() !== article.headline?.trim().toLowerCase() && !/^posted by .+\bpoints?\b/i.test(text)
  );
  if (!source) return '';
  const sentences = source.match(/[^.!?]+[.!?]+(?=\s|$)|.+$/g) || [source];
  const words = sentences.slice(0, 2).join(' ').trim().split(/\s+/);
  return words.length > 52 ? words.slice(0, 52).join(' ') + '…' : words.join(' ');
}

export function articleBody(article) {
  const wordsOf = value => cleanText(value).toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const summary = articleSummary(article);
  const previews = [article.headline, article.summary, article.description, summary].map(value => wordsOf(value).join(' '));
  const summaryWords = wordsOf(summary);
  for (const value of [article.detailed_description, article.content]) {
    if (typeof value !== 'string') continue;
    const paragraphs = value.replace(/<\/(?:p|div|li)>|<br\s*\/?>/gi, '\n')
      .split(/\n+/).map(cleanText).filter(Boolean);
    const words = wordsOf(paragraphs.join(' '));
    const body = words.join(' ');
    if (words.length < 15 || previews.some(preview => preview && (preview.includes(body) ||
      (body.startsWith(preview + ' ') && words.length - preview.split(' ').length < 8)))) continue;

    if (!summaryWords.length || !body.startsWith(summaryWords.join(' ') + ' ')) return paragraphs;
    let remaining = summaryWords.length;
    return paragraphs.flatMap(paragraph => {
      if (!remaining) return [paragraph];
      const matches = [...paragraph.matchAll(/[\p{L}\p{N}]+/gu)];
      if (remaining >= matches.length) {
        remaining -= matches.length;
        return [];
      }
      const continuation = paragraph.slice(matches[remaining].index);
      remaining = 0;
      return [continuation];
    });
  }
  return [];
}

export function publicationLabel(date) {
  if (!date) return '';
  const time = new Date(date).getTime();
  if (!Number.isFinite(time)) return '';
  const day = 86400000;
  const ago = Math.floor(Date.now() / day) - Math.floor(time / day);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  if (ago > 1 && ago < 7) return ago + ' days ago';
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(time);
}

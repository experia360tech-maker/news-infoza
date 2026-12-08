const PROD_URL = 'https://inkedfact.online';

export const MAIN_BACKEND_URL = (process.env.EXPO_PUBLIC_MAIN_BACKEND_URL || PROD_URL).replace(/\/$/, '');
export const SCRAPER_URL = process.env.EXPO_PUBLIC_SCRAPER_URL || PROD_URL;
export const OPTIMIZER_URL = process.env.EXPO_PUBLIC_OPTIMIZER_URL || PROD_URL;
export const WEBSITE_URL = PROD_URL;

export const safeFetch = async (endpoint, options = {}) => {
  const url = endpoint.startsWith('http') ? endpoint : `${MAIN_BACKEND_URL}${endpoint}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  const headers = new Headers(options.headers);

  if (/^https?:\/\/[^/]+\.ngrok-free\.dev\//i.test(url)) {
    headers.set('ngrok-skip-browser-warning', 'true');
  }

  try {
    return await fetch(url, { ...options, headers, signal: options.signal ?? controller.signal });
  } finally {
    clearTimeout(timeout);
  }
};

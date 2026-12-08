const PROD_URL = 'https://inkedfact.online';

export const MAIN_BACKEND_URL = (process.env.EXPO_PUBLIC_MAIN_BACKEND_URL || PROD_URL).replace(/\/$/, '');
export const SCRAPER_URL = process.env.EXPO_PUBLIC_SCRAPER_URL || PROD_URL;
export const OPTIMIZER_URL = process.env.EXPO_PUBLIC_OPTIMIZER_URL || PROD_URL;
export const WEBSITE_URL = PROD_URL;

export const safeFetch = async (endpoint, options = {}) => {
  const url = endpoint.startsWith('http') ? endpoint : `${MAIN_BACKEND_URL}${endpoint}`;
  const { signal, timeoutMs = 10000, ...requestOptions } = options;
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(abort, timeoutMs);
  const headers = new Headers(options.headers);

  if (/^https?:\/\/[^/]+\.ngrok-free\.dev\//i.test(url)) {
    headers.set('ngrok-skip-browser-warning', 'true');
  }

  try {
    return await fetch(url, { ...requestOptions, headers, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
};

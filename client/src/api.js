const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

if (import.meta.env.PROD && !configuredApiUrl) {
  throw new Error('VITE_API_URL must be set to the Railway backend URL.');
}

export const BASE = configuredApiUrl;
export const assetUrl = (u) => (u && u.startsWith('/') ? BASE + u : u);

export async function api(path, opts = {}) {
  const token = localStorage.getItem('token');
  const isForm = opts.body instanceof FormData;
  const headers = { ...(token ? { Authorization: 'Bearer ' + token } : {}) };
  if (opts.body && !isForm) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + '/api' + path, {
    ...opts,
    headers,
    body: opts.body ? (isForm ? opts.body : JSON.stringify(opts.body)) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Kuch ghalat ho gaya');
  return data;
}
/** Thin fetch wrapper: JSON in, JSON out, errors as ApiError with field details. */
export class ApiError extends Error {
  constructor(status, message, details = {}, code = 'ERROR') {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
  }
}

const BASE = import.meta.env.VITE_API_URL ?? '';

async function request(path, { method = 'GET', body, query, signal } = {}) {
  const url = new URL(`${BASE}/api${path}`, window.location.origin);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, value);
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.', {}, 'NETWORK');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error ?? {};
    throw new ApiError(res.status, e.message ?? `Request failed (${res.status})`, e.details ?? {}, e.code);
  }
  return data;
}

export const briefingApi = {
  get: () => request('/briefing'),
};

export const notesApi = {
  list: (query, signal) => request('/notes', { query, signal }),
  stats: () => request('/notes/stats'),
  get: (id) => request(`/notes/${id}`),
  create: (note) => request('/notes', { method: 'POST', body: note }),
  update: (id, note) => request(`/notes/${id}`, { method: 'PUT', body: note }),
  patch: (id, changes) => request(`/notes/${id}`, { method: 'PATCH', body: changes }),
  remove: (id) => request(`/notes/${id}`, { method: 'DELETE' }),
};

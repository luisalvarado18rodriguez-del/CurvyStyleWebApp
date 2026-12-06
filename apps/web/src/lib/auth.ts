export const TOKEN_KEY = 'cs_token';
// Not a secret: only remembers that a cookie session may exist, so the login
// page does not call /auth/refresh for visitors who never signed in.
const SESSION_HINT_KEY = 'cs_session';
// Older versions kept the refresh token here; it is read once to move the
// session to the HttpOnly cookie and then deleted.
const LEGACY_REFRESH_TOKEN_KEY = 'cs_refresh_token';
export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// The API answers with the refresh token in an HttpOnly cookie (scripts
// cannot read it) when this header is present.
export const COOKIE_TRANSPORT = { 'X-Session-Transport': 'cookie' } as const;

let onSessionExpired: () => void = () => {};
let refreshing: Promise<boolean> | null = null;

export const getAccessToken = () => localStorage.getItem(TOKEN_KEY);

export const saveAccessToken = (token: string) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(SESSION_HINT_KEY, '1');
};

export const mayHaveSession = () =>
  !!localStorage.getItem(SESSION_HINT_KEY) || !!localStorage.getItem(LEGACY_REFRESH_TOKEN_KEY);

export const clearTokens = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(SESSION_HINT_KEY);
  localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
};

export const setSessionExpiredHandler = (handler: () => void) => {
  onSessionExpired = handler;
};

export const getAuthHeaders = (): Record<string, string> => {
  const token = getAccessToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

// Readable message from an API error response.
export const errorMessage = async (response: Response, fallback: string) => {
  const body = await response.json().catch(() => ({}));
  return (body as { message?: string; error?: string }).message
    || (body as { error?: string }).error
    || fallback;
};

const requestRefresh = async (): Promise<boolean> => {
  const legacy = localStorage.getItem(LEGACY_REFRESH_TOKEN_KEY);
  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...COOKIE_TRANSPORT },
      body: JSON.stringify(legacy ? { refreshToken: legacy } : {}),
    });
    localStorage.removeItem(LEGACY_REFRESH_TOKEN_KEY);
    if (!response.ok) return false;
    const data = (await response.json()) as { token: string };
    saveAccessToken(data.token);
    return true;
  } catch {
    return false;
  }
};

// One refresh at a time: a second rotation with the same token would be taken as reuse.
export const refreshSession = (): Promise<boolean> => {
  refreshing ??= requestRefresh().finally(() => {
    refreshing = null;
  });
  return refreshing;
};

const withAccessToken = (init: RequestInit = {}): RequestInit => {
  const headers = new Headers(init.headers);
  const token = getAccessToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  return { ...init, headers };
};

export const apiFetch = async (input: string, init?: RequestInit): Promise<Response> => {
  const response = await fetch(input, withAccessToken(init));
  if (response.status !== 401 || !getAccessToken()) return response;
  if (!(await refreshSession())) {
    clearTokens();
    onSessionExpired();
    return response;
  }
  return fetch(input, withAccessToken(init));
};

export const logoutSession = async () => {
  if (getAccessToken())
    await apiFetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    }).catch(() => undefined);
  clearTokens();
};

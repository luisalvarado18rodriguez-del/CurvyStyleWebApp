export const TOKEN_KEY = 'cs_token';
export const REFRESH_TOKEN_KEY = 'cs_refresh_token';
export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export interface SessionTokens {
  token: string;
  refreshToken: string;
}

let onSessionExpired: () => void = () => {};
let refreshing: Promise<boolean> | null = null;

export const getAccessToken = () => localStorage.getItem(TOKEN_KEY);

export const saveTokens = ({ token, refreshToken }: SessionTokens) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
};

export const clearTokens = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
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

const requestRefresh = async (): Promise<boolean> => {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return false;
  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!response.ok) return false;
    saveTokens(await response.json());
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
    await apiFetch(`${API_BASE}/auth/logout`, { method: 'POST' }).catch(() => undefined);
  clearTokens();
};

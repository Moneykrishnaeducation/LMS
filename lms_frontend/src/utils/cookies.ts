export const AUTH_COOKIE_KEYS = {
  ACCESS_TOKEN: 'lms_access',
  REFRESH_TOKEN: 'lms_refresh',
  USER: 'lms_user',
  ROLE: 'lms_role',
} as const;

export const AUTH_SESSION_EXPIRED_EVENT = 'auth:session-expired';
export const AUTOPLAY_COOKIE_KEY = 'lms_autoplay_next';

let inMemoryUser: Record<string, unknown> | null = null;

export function getCookie(name: string): string | null {
  if (typeof document === 'undefined' || name !== 'csrftoken') return null;
  const match = document.cookie.match(/(?:^|; )csrftoken=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function setCookie(_name: string, _value: string, _maxAgeSeconds?: number): void {
  // HttpOnly cookies are set by Django, never JavaScript.
}

export function removeCookie(_name: string): void {
  // HttpOnly cookies are cleared by Django, never JavaScript.
}

export function getCookieJSON<T>(_name: string): T | null { return null; }
export function setCookieJSON(_name: string, _value: unknown, _maxAgeSeconds?: number): void {}

export function getStoredUser<T = Record<string, unknown>>(): T | null {
  return inMemoryUser as T | null;
}

export function setStoredUser(user: Record<string, any>): void {
  inMemoryUser = user ? { ...user } : null;
}

export function clearLegacyLocalStorage(): void {
  // Browser local/session storage is not used for auth state.
}

export function clearAuthCookies(): void {
  inMemoryUser = null;
}

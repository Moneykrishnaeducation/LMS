const DEFAULT_COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // 7 days (matches refresh token lifetime)
const MAX_COOKIE_VALUE_BYTES = 3500;

export const AUTH_COOKIE_KEYS = {
  ACCESS_TOKEN: 'zenler_access_token',
  REFRESH_TOKEN: 'zenler_refresh_token',
  USER: 'zenler_user',
  ROLE: 'zenler_role',
} as const;

export const AUTH_SESSION_EXPIRED_EVENT = 'auth:session-expired';

export const AUTOPLAY_COOKIE_KEY = 'zenler_autoplay_next';

function buildCookieAttributes(maxAgeSeconds: number): string {
  const parts = [
    'path=/',
    `max-age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
    'SameSite=Lax',
  ];
  if (typeof window !== 'undefined' && window.location?.protocol === 'https:') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const encodedPrefix = `${encodeURIComponent(name)}=`;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    if (part.startsWith(encodedPrefix)) {
      const rawValue = part.slice(encodedPrefix.length);
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }
  return null;
}

export function setCookie(
  name: string,
  value: string,
  maxAgeSeconds: number = DEFAULT_COOKIE_MAX_AGE
): void {
  if (typeof document === 'undefined') return;
  const encodedValue = encodeURIComponent(value);
  document.cookie = `${encodeURIComponent(name)}=${encodedValue}; ${buildCookieAttributes(maxAgeSeconds)}`;
}

export function removeCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${encodeURIComponent(name)}=; ${buildCookieAttributes(0)}`;
}

export function getCookieJSON<T>(name: string): T | null {
  const raw = getCookie(name);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function setCookieJSON(
  name: string,
  value: unknown,
  maxAgeSeconds: number = DEFAULT_COOKIE_MAX_AGE
): void {
  try {
    const serialized = JSON.stringify(value);
    if (encodeURIComponent(serialized).length <= MAX_COOKIE_VALUE_BYTES) {
      setCookie(name, serialized, maxAgeSeconds);
    }
  } catch {
    // ignore serialization errors
  }
}

export function getStoredUser<T = Record<string, unknown>>(): T | null {
  return getCookieJSON<T>(AUTH_COOKIE_KEYS.USER);
}

export function setStoredUser(user: Record<string, any>): void {
  if (!user) return;
  try {
    let candidate = { ...user };
    let serialized = JSON.stringify(candidate);

    // Strip oversized inline data-URI images or large nested profile blobs if needed to stay within 4KB cookie limits
    if (encodeURIComponent(serialized).length > MAX_COOKIE_VALUE_BYTES) {
      if (typeof candidate.profile_image === 'string' && candidate.profile_image.startsWith('data:')) {
        candidate.profile_image = undefined;
      }
      serialized = JSON.stringify(candidate);
    }

    if (encodeURIComponent(serialized).length > MAX_COOKIE_VALUE_BYTES && candidate.profile) {
      candidate = { ...candidate, profile: undefined };
      serialized = JSON.stringify(candidate);
    }

    if (encodeURIComponent(serialized).length <= MAX_COOKIE_VALUE_BYTES) {
      setCookie(AUTH_COOKIE_KEYS.USER, serialized);
    }
  } catch {
    // ignore serialization errors
  }
}

export function clearLegacyLocalStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const storage = window.localStorage;
    if (!storage) return;
    const legacyKeys = [
      AUTH_COOKIE_KEYS.ACCESS_TOKEN,
      AUTH_COOKIE_KEYS.REFRESH_TOKEN,
      AUTH_COOKIE_KEYS.USER,
      AUTH_COOKIE_KEYS.ROLE,
      'zenler_verifications',
      AUTOPLAY_COOKIE_KEY,
    ];
    for (const key of legacyKeys) {
      storage.removeItem(key);
    }
    for (let i = storage.length - 1; i >= 0; i -= 1) {
      const key = storage.key(i);
      if (key && key.startsWith('course_progress_')) {
        storage.removeItem(key);
      }
    }
  } catch {
    // ignore storage access restrictions
  }
}

export function clearAuthCookies(): void {
  removeCookie(AUTH_COOKIE_KEYS.ACCESS_TOKEN);
  removeCookie(AUTH_COOKIE_KEYS.REFRESH_TOKEN);
  removeCookie(AUTH_COOKIE_KEYS.USER);
  removeCookie(AUTH_COOKIE_KEYS.ROLE);
  clearLegacyLocalStorage();
}

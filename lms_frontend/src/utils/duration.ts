/**
 * Format seconds into a standard video clock string (m:ss or h:mm:ss), e.g. 99 -> "1:39".
 */
export function formatClockDuration(totalSeconds?: number | null): string {
  const secs = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const hours = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const remSecs = secs % 60;

  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(remSecs).padStart(2, '0')}`;
  }
  return `${mins}:${String(remSecs).padStart(2, '0')}`;
}

/**
 * Format duration from seconds (preferred) or minutes fallback for course cards/badges.
 */
export function formatCourseDurationLabel(
  totalSeconds?: number | null,
  durationMinutes?: number | null
): string {
  const secs = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (secs > 0) {
    return formatClockDuration(secs);
  }
  const mins = Math.max(0, Math.round(Number(durationMinutes) || 0));
  if (mins > 0) {
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = mins % 60;
      return m > 0 ? `${h}h ${m}m` : `${h}h`;
    }
    return `${mins} min${mins === 1 ? '' : 's'}`;
  }
  return '0:00';
}

export function isDirectVideoUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return false;
  if (trimmed.includes('youtube.com') || trimmed.includes('youtu.be') || trimmed.includes('vimeo.com')) {
    return false;
  }
  return true;
}

/**
 * Extract true video duration in whole seconds using an in-memory HTML5 video element.
 */
export function probeVideoDuration(source: File | string): Promise<number | null> {
  if (typeof source === 'string' && !isDirectVideoUrl(source)) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';

    let objectUrl: string | null = null;
    let settled = false;

    const cleanup = () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
      video.removeAttribute('src');
      video.load();
    };

    const finish = (val: number | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve(val);
    };

    const timer = window.setTimeout(() => finish(null), 8000);

    video.onloadedmetadata = () => {
      const d = video.duration;
      if (Number.isFinite(d) && d > 0) {
        finish(Math.round(d));
      } else {
        finish(null);
      }
    };

    video.onerror = () => finish(null);

    if (source instanceof File) {
      objectUrl = URL.createObjectURL(source);
      video.src = objectUrl;
    } else {
      video.src = source;
    }
  });
}

/**
 * Video Thumbnail Extractor Utilities
 * Captures high-resolution video frames directly from HTML5 video or video URLs
 * and converts them into uploadable image Files or Data URLs.
 */

export async function captureVideoFrameToFile(
  videoSource: string | HTMLVideoElement,
  seekTime: number = 1.0,
  filename: string = 'video_thumbnail.jpg'
): Promise<File> {
  return new Promise((resolve, reject) => {
    let video: HTMLVideoElement;
    let isTemp = false;

    if (typeof videoSource === 'string') {
      
      isTemp = true;
      video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.preload = 'auto';
      video.src = videoSource;
    } else {
      video = videoSource;
    }

    const doCapture = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 360;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          if (isTemp) video.remove();
          return reject(new Error('Canvas 2D context unavailable'));
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (isTemp) video.remove();
          if (blob) {
            const file = new File([blob], filename, { type: 'image/jpeg' });
            resolve(file);
          } else {
            reject(new Error('Failed to create image blob from video frame'));
          }
        }, 'image/jpeg', 0.9);
      } catch (err) {
        if (isTemp) video.remove();
        reject(err);
      }
    };

    if (!isTemp) {
      doCapture();
    } else {
      video.onloadedmetadata = () => {
        video.currentTime = Math.min(seekTime, video.duration > 0.5 ? seekTime : video.duration / 2);
      };
      video.onseeked = () => {
        doCapture();
      };
      video.onerror = () => {
        video.remove();
        reject(new Error('Failed to load video for thumbnail extraction'));
      };
    }
  });
}

export async function captureVideoFrameToDataUrl(
  videoSource: string | HTMLVideoElement,
  seekTime: number = 1.0
): Promise<string> {
  return new Promise((resolve, reject) => {
    let video: HTMLVideoElement;
    let isTemp = false;

    if (typeof videoSource === 'string') {
      isTemp = true;
      video = document.createElement('video');
      video.crossOrigin = 'anonymous';
      video.muted = true;
      video.preload = 'auto';
      video.src = videoSource;
    } else {
      video = videoSource;
    }

    const doCapture = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 360;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          if (isTemp) video.remove();
          return reject(new Error('Canvas 2D context unavailable'));
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        if (isTemp) video.remove();
        resolve(dataUrl);
      } catch (err) {
        if (isTemp) video.remove();
        reject(err);
      }
    };

    if (!isTemp) {
      doCapture();
    } else {
      video.onloadedmetadata = () => {
        video.currentTime = Math.min(seekTime, video.duration > 0.5 ? seekTime : video.duration / 2);
      };
      video.onseeked = () => {
        doCapture();
      };
      video.onerror = () => {
        video.remove();
        reject(new Error('Failed to load video for thumbnail extraction'));
      };
    }
  });
}

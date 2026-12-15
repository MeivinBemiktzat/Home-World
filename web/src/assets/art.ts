// Hand-made game art (cut from the illustration sheets). Every sprite is bundled with the app.
const urls = import.meta.glob('./sprites/*.webp', { eager: true, import: 'default' }) as Record<string, string>;

export const ART: Record<string, string> = {};
for (const [path, url] of Object.entries(urls)) ART[path.replace('./sprites/', '').replace('.webp', '')] = url;

const images = new Map<string, HTMLImageElement>();

/** Loads every sprite into memory (called once while booting). */
export function preloadArt(onProgress?: (k: number) => void): Promise<void> {
  const names = Object.keys(ART);
  let done = 0;
  return Promise.all(
    names.map(
      (n) =>
        new Promise<void>((res) => {
          const img = new Image();
          img.onload = img.onerror = () => {
            done++;
            onProgress?.(done / names.length);
            res();
          };
          img.src = ART[n];
          images.set(n, img);
        }),
    ),
  ).then(() => undefined);
}

export function artImage(name: string): HTMLImageElement | null {
  const im = images.get(name);
  return im && im.complete && im.naturalWidth ? im : null;
}

/** A sprite as an <img> element. */
export function sprite(name: string, size = 32, extra: Partial<CSSStyleDeclaration> = {}): HTMLImageElement {
  const img = document.createElement('img');
  img.src = ART[name] || '';
  img.alt = '';
  img.draggable = false;
  img.className = 'fluent';
  Object.assign(img.style, { width: size + 'px', height: size + 'px' }, extra);
  return img;
}

/** Draws a sprite into a square canvas of the given size (scaled by k, centred). */
export function spriteCanvas(name: string, size: number, k = 1): HTMLCanvasElement | null {
  const im = artImage(name);
  if (!im) return null;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  const s = size * k;
  const ar = im.naturalWidth / im.naturalHeight;
  const w = ar >= 1 ? s : s * ar, h = ar >= 1 ? s / ar : s;
  ctx.drawImage(im, (size - w) / 2, (size - h) / 2, w, h);
  return c;
}

// Yosef's expressions (for speech bubbles and dialogs)
export type Mood = 'smile' | 'laugh' | 'wink' | 'thumbs' | 'wave' | 'think' | 'surprised' | 'cheer' | 'point' | 'hammer' | 'plans' | 'sweat' | 'proud' | 'confused' | 'brush' | 'coin' | 'sad' | 'yawn' | 'shh' | 'clap';
export function yosef(mood: Mood = 'smile') {
  return ART['f_' + mood] || ART.f_smile;
}

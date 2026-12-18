// Miniaturas: quadros congelados em canvas, capturados uma vez por clipe e guardados em memória.
import { mediaUrl } from "@/data";

const cache = new Map<string, string | null>();
const pending = new Map<string, Promise<string | null>>();
let chain: Promise<unknown> = Promise.resolve();

function capture(src: string, t: number): Promise<string | null> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    let done = false;
    const finish = (r: string | null): void => {
      if (done) return;
      done = true;
      v.removeAttribute("src");
      v.load();
      resolve(r);
    };
    const timeout = setTimeout(() => finish(null), 8000);
    v.crossOrigin = "anonymous";
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.onloadeddata = () => {
      v.currentTime = Math.min(t, Math.max(0, (v.duration || t) - 0.2));
    };
    v.onseeked = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 320;
        c.height = 180;
        c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
        clearTimeout(timeout);
        finish(c.toDataURL("image/jpeg", 0.62));
      } catch {
        clearTimeout(timeout);
        finish(null);
      }
    };
    v.onerror = () => {
      clearTimeout(timeout);
      finish(null);
    };
    v.src = src;
  });
}

export function grabFrame(videoKey: string, t = 3): Promise<string | null> {
  const id = `${videoKey}@${t}`;
  const hit = cache.get(id);
  if (hit !== undefined) return Promise.resolve(hit);
  const wait = pending.get(id);
  if (wait) return wait;
  const src = mediaUrl(videoKey);
  if (!src) return Promise.resolve(null);
  const p = chain.then(() => capture(src, t)).then((r) => {
    cache.set(id, r);
    pending.delete(id);
    return r;
  });
  chain = p;
  pending.set(id, p);
  return p;
}

let noiseUrl: string | null = null;
/** Textura de grão gerada uma vez; a animação é feita por CSS (12 quadros por segundo). */
export function getNoiseUrl(): string {
  if (noiseUrl) return noiseUrl;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d");
  if (!ctx) return "";
  const img = ctx.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 34;
  }
  ctx.putImageData(img, 0, 0);
  noiseUrl = c.toDataURL("image/png");
  return noiseUrl;
}

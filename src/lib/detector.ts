// IA real no navegador: TensorFlow.js + COCO-SSD (lite_mobilenet_v2), carregada sob demanda.
import { useEffect, useRef, useState } from "react";
import type { ObjectDetection } from "@tensorflow-models/coco-ssd";
import type { Box, DetClass } from "@/data/tracks";

let modelPromise: Promise<ObjectDetection> | null = null;

export function loadDetector(): Promise<ObjectDetection> {
  if (!modelPromise) {
    modelPromise = (async () => {
      const tf = await import("@tensorflow/tfjs");
      await tf.ready();
      const coco = await import("@tensorflow-models/coco-ssd");
      return coco.load({ base: "lite_mobilenet_v2" });
    })();
    modelPromise.catch(() => {
      modelPromise = null;
    });
  }
  return modelPromise;
}

const COCO_PT: Record<string, DetClass> = {
  person: "pessoa",
  truck: "caminhão",
  bus: "caminhão",
  car: "veículo",
  motorcycle: "moto",
  suitcase: "volume",
  backpack: "volume",
  handbag: "volume",
};

function iou(a: Box, b: Omit<Box, "id">): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const uni = a.w * a.h + b.w * b.h - inter;
  return uni > 0 ? inter / uni : 0;
}

/** Mantém o ID de track por IoU simples e suaviza as caixas entre quadros. */
export class Tracker {
  private tracks: { box: Box; miss: number }[] = [];
  private next = 1180;

  update(dets: Omit<Box, "id">[]): Box[] {
    const usados = new Set<number>();
    const novos: { box: Box; miss: number }[] = [];
    for (const d of dets) {
      let melhor = -1;
      let melhorIou = 0.25;
      this.tracks.forEach((t, i) => {
        if (usados.has(i) || t.box.cls !== d.cls) return;
        const v = iou(t.box, d);
        if (v > melhorIou) {
          melhorIou = v;
          melhor = i;
        }
      });
      const prev = melhor >= 0 ? this.tracks[melhor] : undefined;
      if (prev) {
        usados.add(melhor);
        const k = 0.55;
        novos.push({
          miss: 0,
          box: {
            ...d,
            id: prev.box.id,
            x: prev.box.x + (d.x - prev.box.x) * k,
            y: prev.box.y + (d.y - prev.box.y) * k,
            w: prev.box.w + (d.w - prev.box.w) * k,
            h: prev.box.h + (d.h - prev.box.h) * k,
          },
        });
      } else {
        this.next += 1;
        novos.push({ miss: 0, box: { ...d, id: this.next } });
      }
    }
    // tolera 3 quadros de oclusão antes de encerrar o track
    this.tracks.forEach((t, i) => {
      if (!usados.has(i) && t.miss < 3) novos.push({ box: t.box, miss: t.miss + 1 });
    });
    this.tracks = novos;
    return novos.filter((t) => t.miss === 0).map((t) => t.box);
  }
}

export type DetectorStatus = "idle" | "loading" | "running" | "blocked" | "error";

export interface LiveDetection {
  boxes: Box[];
  ms: number;
  fps: number;
  status: DetectorStatus;
}

const IDLE: LiveDetection = { boxes: [], ms: 0, fps: 0, status: "idle" };
const TARGET_INTERVAL_MS = 90;

/** Roda a inferência real sobre um <video>. Se o canvas ficar "tainted" (CORS), devolve status "blocked". */
export function useLiveDetection(getVideo: () => HTMLVideoElement | null, enabled: boolean): LiveDetection {
  const [out, setOut] = useState<LiveDetection>(IDLE);
  const getRef = useRef(getVideo);
  getRef.current = getVideo;

  useEffect(() => {
    if (!enabled) {
      setOut(IDLE);
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tracker = new Tracker();
    setOut({ ...IDLE, status: "loading" });

    loadDetector()
      .then((model) => {
        if (!alive) return;
        let emaMs = 0;
        let emaFps = 0;
        let last = performance.now();
        const step = async (): Promise<void> => {
          if (!alive) return;
          const v = getRef.current();
          const t0 = performance.now();
          if (v && v.readyState >= 2 && v.videoWidth > 0) {
            try {
              const dets = await model.detect(v, 14, 0.4);
              if (!alive) return;
              const ms = performance.now() - t0;
              const dt = performance.now() - last;
              last = performance.now();
              emaMs = emaMs === 0 ? ms : emaMs * 0.8 + ms * 0.2;
              emaFps = emaFps === 0 ? 1000 / dt : emaFps * 0.8 + (1000 / dt) * 0.2;
              const mapped: Omit<Box, "id">[] = [];
              for (const d of dets) {
                const cls = COCO_PT[d.class];
                if (!cls) continue;
                mapped.push({
                  cls,
                  x: d.bbox[0] / v.videoWidth,
                  y: d.bbox[1] / v.videoHeight,
                  w: d.bbox[2] / v.videoWidth,
                  h: d.bbox[3] / v.videoHeight,
                  score: d.score,
                });
              }
              setOut({ boxes: tracker.update(mapped), ms: emaMs, fps: emaFps, status: "running" });
            } catch (err) {
              if (!alive) return;
              const msg = err instanceof Error ? `${err.name} ${err.message}` : String(err);
              setOut({ ...IDLE, status: /secur|taint|cross-origin/i.test(msg) ? "blocked" : "error" });
              return;
            }
          }
          timer = setTimeout(() => void step(), Math.max(0, TARGET_INTERVAL_MS - (performance.now() - t0)));
        };
        void step();
      })
      .catch(() => {
        if (alive) setOut({ ...IDLE, status: "error" });
      });

    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [enabled]);

  return out;
}

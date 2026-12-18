// Camada de detecção roteirizada, sincronizada ao currentTime do vídeo.
// raw/tracks.json: detecções pré-computadas (COCO-SSD) dos clipes do kit, 4 quadros por segundo.
export type DetClass = "pessoa" | "caminhão" | "veículo" | "moto" | "volume" | "empilhadeira" | "caixa" | "palete";
export const CLASSES: readonly DetClass[] = ["pessoa", "caminhão", "veículo", "moto", "volume", "empilhadeira", "caixa", "palete"];

export interface Box {
  id: number;
  cls: DetClass;
  x: number;
  y: number;
  w: number;
  h: number;
  score: number;
}

/** [id, classe, x, y, w, h (milésimos), score (centésimos)] */
type RawObj = [number, number, number, number, number, number, number];
interface RawTrack {
  dur: number;
  f: RawObj[][];
}

const FPS = 4;
let data: Record<string, RawTrack> | null = null;
let loading: Promise<void> | null = null;

export function loadTracks(): Promise<void> {
  loading ??= import("./raw/tracks.json").then((m) => {
    data = m.default as unknown as Record<string, RawTrack>;
  });
  return loading;
}

export const DET_VAR: Record<DetClass, string> = {
  pessoa: "var(--det-pessoa)",
  caminhão: "var(--det-caminhao)",
  veículo: "var(--det-veiculo)",
  moto: "var(--det-veiculo)",
  volume: "var(--det-volume)",
  empilhadeira: "var(--det-empilhadeira)",
  caixa: "var(--det-caixa)",
  palete: "var(--det-palete)",
};

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const jitter = (id: number, t: number): number => Math.sin(id * 12.9898 + t * 2.1) * 0.03;

export function boxesAt(key: string, t: number): Box[] {
  const track = data?.[key];
  if (!track || track.f.length === 0) return [];
  const pos = (((t % track.dur) + track.dur) % track.dur) * FPS;
  const i = Math.min(track.f.length - 1, Math.floor(pos));
  const k = pos - i;
  const a = track.f[i] ?? [];
  const b = track.f[i + 1] ?? a;
  return a.map((o) => {
    const n = b.find((x) => x[0] === o[0]) ?? o;
    return {
      id: 1000 + o[0],
      cls: CLASSES[o[1]] ?? "pessoa",
      x: lerp(o[2], n[2], k) / 1000,
      y: lerp(o[3], n[3], k) / 1000,
      w: lerp(o[4], n[4], k) / 1000,
      h: lerp(o[5], n[5], k) / 1000,
      score: Math.min(0.99, Math.max(0.4, o[6] / 100 + jitter(o[0], t))),
    };
  });
}

const tri = (v: number): number => {
  const f = v - Math.floor(v);
  return f < 0.5 ? f * 2 : 2 - f * 2;
};

/** Cena sintética do fallback (quando o vídeo não carrega): mesma função alimenta o canvas e as caixas. */
export function syntheticBoxes(t: number, seed: number): Box[] {
  const fx = 0.06 + 0.62 * tri(t / 16 + seed * 0.13);
  const px = 0.82 - 0.6 * tri(t / 21 + seed * 0.29);
  const boxes: Box[] = [
    { id: 2100 + seed, cls: "palete", x: 0.4, y: 0.66, w: 0.2, h: 0.1, score: 0.97 + jitter(1, t) * 0.5 },
    { id: 2200 + seed, cls: "empilhadeira", x: fx, y: 0.4, w: 0.19, h: 0.3, score: 0.95 + jitter(2, t) },
    { id: 2300 + seed, cls: "pessoa", x: px, y: 0.34, w: 0.065, h: 0.36, score: 0.94 + jitter(3, t) },
  ];
  for (let i = 0; i < 3; i += 1) {
    boxes.push({ id: 2400 + seed * 10 + i, cls: "caixa", x: 0.415 + i * 0.058, y: 0.55, w: 0.052, h: 0.11, score: 0.91 + jitter(4 + i, t) });
  }
  return boxes;
}

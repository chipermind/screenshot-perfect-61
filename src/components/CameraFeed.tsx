import { useCallback, useEffect, useId, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Camera as CameraIcon, Columns2, Layers, Maximize2, Minus, Plus, Zap,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { mediaUrl, zonaNome, type Camera } from "@/data";
import { REGRAS } from "@/data/cameraAi";
import { DET_VAR, boxesAt, loadTracks, syntheticBoxes, type Box } from "@/data/tracks";
import { useConfig } from "@/config/formaggio";
import { DEMO_START, engine, useEngine, useNow } from "@/sim/engine";
import { useLiveDetection } from "@/lib/detector";
import { getNoiseUrl } from "@/lib/frames";
import { acquireSlot, releaseSlot } from "@/lib/videoSlots";
import { fmtDateTime, fmtNum, isNight } from "@/lib/format";
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SyntheticScene } from "./SyntheticScene";
import { SIM } from "./kit";

export interface FeedLayers {
  det: boolean;
  trails: boolean;
  zones: boolean;
  heat: boolean;
}
const LAYERS_ON: FeedLayers = { det: true, trails: true, zones: true, heat: false };
const LAYER_LABEL: Record<keyof FeedLayers, string> = {
  det: "Detecções",
  trails: "Trilhas",
  zones: "Zonas e linhas",
  heat: "Heatmap",
};

export interface CasoCena {
  /** Contagem da IA na linha virtual. */
  contagem: number;
  /** Leituras do WMS para comparação. */
  wms: number;
  alerta: boolean;
}

export interface CameraFeedProps {
  cam: Camera;
  className?: string;
  toolbar?: boolean;
  /** Liga a inferência real (TF.js) neste tile. */
  live?: boolean;
  /** Abre com o slider CFTV × AntiF. */
  compare?: boolean;
  /** Posição do slider controlada de fora (0–100), usada no modo apresentação. */
  comparePos?: number;
  caso?: CasoCena;
  onOpen?: () => void;
  overlay?: ReactNode;
  /** Garante vaga entre os 9 vídeos ativos (player e cenas em destaque). */
  priority?: boolean;
  /** Recebe o elemento <video>, para snapshot e ferramentas externas. */
  onVideo?: (v: HTMLVideoElement | null) => void;
  /** Recebe as caixas visíveis a cada atualização (contagem por linha em /testar). */
  onBoxes?: (boxes: Box[]) => void;
  ai?: boolean;
  stream?: MediaStream | null;
}

function corners(x: number, y: number, w: number, h: number, s: number): string {
  const l = Math.min(s, w / 3, h / 3);
  return `M${x},${y + l}V${y}H${x + l} M${x + w - l},${y}H${x + w}V${y + l} M${x + w},${y + h - l}V${y + h}H${x + w - l} M${x + l},${y + h}H${x}V${y + h - l}`;
}

export function CameraFeed({
  cam, className, toolbar = true, live = false, compare = false, comparePos, caso, onOpen, overlay,
  priority = false, onVideo, onBoxes, ai = true, stream = null,
}: CameraFeedProps) {
  const uid = useId();
  const cfg = useConfig();
  const faceBlur = useEngine((s) => s.faceBlur);
  const now = useNow(1000);
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trails = useRef(new Map<number, [number, number][]>());
  const lastTrailT = useRef(-1);
  const startedAt = useRef(false);

  const [failed, setFailed] = useState(false);
  const [cors, setCors] = useState(true);
  const [visible, setVisible] = useState(false);
  const [size, setSize] = useState({ w: 480, h: 270 });
  const [t, setT] = useState(0);
  const [layers, setLayers] = useState<FeedLayers>(LAYERS_ON);
  const [cmp, setCmp] = useState(compare);
  const [pos, setPos] = useState(50);
  const [liveOn, setLiveOn] = useState(live);
  const [flash, setFlash] = useState(0);
  const [glitch, setGlitch] = useState(false);
  const [ptz, setPtz] = useState({ z: 1, x: 0, y: 0 });
  const [noise, setNoise] = useState("");

  const src = cam.src ?? mediaUrl(cam.video);
  const foto = cfg.fotosCameras[cam.id];
  const nome = cfg.nomesCameras[cam.id] ?? cam.nome;
  const seed = Number(cam.id.replace(/\D/g, "")) || 1;
  const night = isNight(now);
  const degraded = cam.status === "degradada";
  const noVideo = failed || (!src && !stream);
  const regras = REGRAS[cam.id];
  const sliderPos = comparePos ?? pos;
  const comparing = cmp || comparePos !== undefined;

  useEffect(() => setLiveOn(live), [live]);
  useEffect(() => setCmp(compare), [compare]);
  useEffect(() => {
    setNoise(getNoiseUrl());
    void loadTracks();
  }, []);
  useEffect(() => {
    setFailed(false);
    setCors(true);
    startedAt.current = false;
  }, [src]);

  // Visibilidade e tamanho: tiles fora da tela pausam.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => setVisible(entries.some((e) => e.isIntersecting)), { threshold: 0.05 });
    io.observe(el);
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 480, h: el.clientHeight || 270 }));
    ro.observe(el);
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || noVideo) return;
    if (stream) v.srcObject = stream;
    if (visible && acquireSlot(uid, priority || liveOn)) {
      v.play().catch(() => undefined);
      return () => {
        v.pause();
        releaseSlot(uid);
      };
    }
    v.pause();
    return undefined;
  }, [visible, noVideo, uid, priority, liveOn, src, stream, cors]);

  // Relógio da camada de IA: 8 atualizações por segundo, presas ao currentTime do vídeo.
  useEffect(() => {
    if (!visible) return;
    const id = setInterval(() => {
      const v = videoRef.current;
      setT(v && !noVideo && v.readyState >= 2 ? v.currentTime : performance.now() / 1000);
    }, 125);
    return () => clearInterval(id);
  }, [visible, noVideo]);

  // Glitch raro de reconexão (1,5 s).
  useEffect(() => {
    if (!visible || priority) return;
    let off: ReturnType<typeof setTimeout> | null = null;
    const on = setTimeout(() => {
      setGlitch(true);
      off = setTimeout(() => setGlitch(false), 1500);
    }, 70000 + Math.random() * 200000);
    return () => {
      clearTimeout(on);
      if (off) clearTimeout(off);
    };
  }, [visible, priority]);

  const getVideo = useCallback(() => videoRef.current, []);
  const det = useLiveDetection(getVideo, liveOn && !noVideo && visible);
  const liveRunning = det.status === "running";
  const boxes: Box[] = !ai
    ? []
    : liveRunning
      ? det.boxes
      : noVideo
        ? syntheticBoxes(t, seed)
        : cam.src || stream
          ? []
          : boxesAt(cam.video, t);

  useEffect(() => {
    onBoxes?.(boxes);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, det.boxes]);

  if (lastTrailT.current !== t) {
    lastTrailT.current = t;
    const seen = new Set<number>();
    for (const b of boxes) {
      seen.add(b.id);
      const list = trails.current.get(b.id) ?? [];
      list.push([b.x + b.w / 2, b.y + b.h]);
      if (list.length > 16) list.shift();
      trails.current.set(b.id, list);
    }
    for (const id of trails.current.keys()) if (!seen.has(id)) trails.current.delete(id);
  }

  const W = size.w;
  const H = size.h;
  const big = W > 560;
  const fs = Math.max(8.5, Math.min(15, W / 58));
  const linha = regras?.linha;
  const contagem = caso?.contagem ?? (linha ? linha.base + Math.floor((now - DEMO_START) / 1000 / linha.periodo) : 0);
  const lineColor = caso?.alerta ? "var(--crit)" : "var(--brand-yellow)";
  const bitrate = 3.8 + Math.sin(now / 2300 + seed) * 0.35;

  const drag = (e: RPointerEvent<HTMLDivElement>): void => {
    const r = boxRef.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.min(96, Math.max(4, ((e.clientX - r.left) / r.width) * 100)));
  };

  const snapshot = (): void => {
    setFlash((f) => f + 1);
    toast.success(`Snapshot de ${cam.id} capturado`, { description: `Anexado às evidências ${SIM}` });
  };
  const fullscreen = (): void => {
    const el = boxRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else el.requestFullscreen().catch(() => toast.error("Tela cheia indisponível neste navegador"));
  };

  const videoFilter = `${night ? "grayscale(1) contrast(1.28) brightness(0.92)" : "saturate(0.72) contrast(1.16)"} blur(${degraded ? 2.6 : 0.3}px)`;

  return (
    <div
      ref={boxRef}
      className={cn(
        "tile-bg group/feed relative aspect-video w-full select-none overflow-hidden rounded-md border font-mono [&:fullscreen]:aspect-auto [&:fullscreen]:h-screen [&:fullscreen]:rounded-none",
        onOpen && "cursor-pointer",
        className,
      )}
      onClick={onOpen}
    >
      <div
        className="absolute inset-0 transition-transform duration-500"
        style={{ transform: `scale(${ptz.z}) translate(${ptz.x}%, ${ptz.y}%)` }}
      >
        {noVideo ? (
          foto ? (
            <img src={foto} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ filter: videoFilter }} />
          ) : (
            <SyntheticScene t={t} seed={seed} night={night} />
          )
        ) : (
          <video
            key={`${src ?? "stream"}-${cors ? "c" : "n"}`}
            ref={(v) => {
              videoRef.current = v;
              onVideo?.(v);
            }}
            src={stream ? undefined : (src ?? undefined)}
            poster={foto}
            muted
            loop
            playsInline
            preload="auto"
            crossOrigin={cors && !cam.src && !stream ? "anonymous" : undefined}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ filter: videoFilter }}
            onLoadedMetadata={(e) => {
              const v = e.currentTarget;
              if (!startedAt.current && Number.isFinite(v.duration) && !cam.src) {
                startedAt.current = true;
                v.currentTime = Math.random() * v.duration * 0.8;
              }
            }}
            onError={() => {
              // Sem CORS o vídeo ainda toca; só a leitura de pixels (IA real) fica bloqueada.
              if (cors && !cam.src) setCors(false);
              else setFailed(true);
            }}
          />
        )}

        {/* Camada de IA */}
        <div
          className="absolute inset-0"
          style={comparing ? { clipPath: `inset(0 0 0 ${sliderPos}%)` } : undefined}
        >
          {faceBlur && layers.det
            ? boxes
                .filter((b) => b.cls === "pessoa")
                .map((b) => (
                  <div
                    key={`f${b.id}`}
                    className="absolute rounded-sm backdrop-blur-md"
                    style={{
                      left: `${(b.x + b.w * 0.18) * 100}%`,
                      top: `${b.y * 100}%`,
                      width: `${b.w * 0.64 * 100}%`,
                      height: `${Math.min(b.h * 0.28, 0.3) * 100}%`,
                    }}
                  />
                ))
            : null}
          <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
            <defs>
              <filter id={`${uid}-blur`}>
                <feGaussianBlur stdDeviation={W / 22} />
              </filter>
            </defs>
            {layers.heat ? (
              <g filter={`url(#${uid}-blur)`} opacity="0.55">
                <circle cx={W * 0.32} cy={H * 0.68} r={W * 0.14} fill="var(--crit)" />
                <circle cx={W * 0.6} cy={H * 0.6} r={W * 0.1} fill="var(--warn)" />
                <circle cx={W * 0.78} cy={H * 0.74} r={W * 0.08} fill="var(--ok)" />
              </g>
            ) : null}
            {layers.zones && regras?.zona ? (
              <g>
                <polygon
                  points={regras.zona.pontos.map(([x, y]) => `${x * W},${y * H}`).join(" ")}
                  fill="var(--crit)"
                  fillOpacity="0.12"
                  stroke="var(--crit)"
                  strokeOpacity="0.7"
                  strokeDasharray="6 4"
                  strokeWidth="1.2"
                />
                <text
                  x={(regras.zona.pontos[0]?.[0] ?? 0) * W + 6}
                  y={(regras.zona.pontos[0]?.[1] ?? 0) * H + fs + 4}
                  fontSize={fs * 0.9}
                  fill="var(--crit)"
                  className="osd-shadow"
                >
                  {regras.zona.rotulo}
                </text>
              </g>
            ) : null}
            {layers.zones && linha ? (
              <g>
                <line
                  x1={linha.x1 * W} y1={linha.y1 * H} x2={linha.x2 * W} y2={linha.y2 * H}
                  stroke={lineColor} strokeWidth={caso?.alerta ? 3 : 1.6} strokeDasharray="10 6"
                  className={caso?.alerta ? "animate-blink" : undefined}
                />
                <path
                  d={`M${((linha.x1 + linha.x2) / 2) * W - 6},${linha.y1 * H - 14} l6,10 l6,-10`}
                  fill="none" stroke={lineColor} strokeWidth="1.6"
                />
                <g key={contagem} className="animate-pop" style={{ transformOrigin: `${linha.x1 * W}px ${linha.y1 * H}px` }}>
                  <rect
                    x={linha.x1 * W} y={linha.y1 * H + 5}
                    width={(caso ? 30 : linha.rotulo.length + 6) * fs * 0.62 + 10} height={fs + 8} rx="2"
                    fill="var(--ink)" fillOpacity="0.78" stroke={lineColor} strokeWidth="0.8"
                  />
                  <text x={linha.x1 * W + 5} y={linha.y1 * H + fs + 9} fontSize={fs} fill={lineColor} fontWeight="600">
                    {caso ? `Contagem IA: ${contagem} · WMS: ${caso.wms}` : `${linha.rotulo}: ${contagem}`}
                  </text>
                </g>
              </g>
            ) : null}
            {layers.trails
              ? boxes.map((b) => {
                  const pts = trails.current.get(b.id);
                  return pts && pts.length > 2 ? (
                    <polyline
                      key={`t${b.id}`}
                      points={pts.map(([x, y]) => `${x * W},${y * H}`).join(" ")}
                      fill="none" stroke={DET_VAR[b.cls]} strokeOpacity="0.7" strokeWidth="1.4" strokeDasharray="2 5" strokeLinecap="round"
                    />
                  ) : null;
                })
              : null}
            {layers.det
              ? boxes.map((b) => {
                  const x = b.x * W;
                  const y = b.y * H;
                  const w = b.w * W;
                  const h = b.h * H;
                  const c = DET_VAR[b.cls];
                  const label = `${b.cls} ${b.score.toFixed(2).replace(".", ",")}`;
                  const lw = label.length * fs * 0.62 + 8;
                  const ly = y > fs + 6 ? y - fs - 5 : y + 1;
                  return (
                    <g key={b.id}>
                      <rect x={x} y={y} width={w} height={h} fill={c} fillOpacity="0.05" stroke={c} strokeOpacity="0.45" strokeWidth="1" />
                      <path d={corners(x, y, w, h, 14)} fill="none" stroke={c} strokeWidth="2.2" />
                      <rect x={x} y={ly} width={lw} height={fs + 5} fill={c} />
                      <text x={x + 4} y={ly + fs + 0.5} fontSize={fs} fontWeight="600" fill="var(--ink)">
                        {label}
                      </text>
                      {big || w > 60 ? (
                        <text x={x + w - 2} y={y + h + fs + 2} fontSize={fs * 0.85} textAnchor="end" fill={c} className="osd-shadow">
                          #T-{b.id}
                        </text>
                      ) : null}
                    </g>
                  );
                })
              : null}
          </svg>
          {overlay}
        </div>
      </div>

      {/* Tratamento de CFTV */}
      <div className="animate-grain pointer-events-none absolute -inset-8 opacity-60 mix-blend-overlay" style={{ backgroundImage: `url(${noise})` }} />
      <div className="scanlines pointer-events-none absolute inset-0" />
      <div className="vignette pointer-events-none absolute inset-0" />
      {glitch ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/60">
          <div className="animate-glitch absolute inset-0 bg-foreground/10" />
          <span className="osd-shadow text-[10px] tracking-widest text-warn">RECONECTANDO…</span>
        </div>
      ) : null}
      {flash > 0 ? <div key={flash} className="animate-flash pointer-events-none absolute inset-0 bg-foreground" /> : null}

      {/* OSD de NVR */}
      <div className="osd-shadow pointer-events-none absolute inset-0 flex flex-col justify-between p-1.5 text-foreground" style={{ fontSize: Math.max(8, fs * 0.82) }}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-semibold">
              {cam.id} · {nome}
            </div>
            {big ? <div className="truncate opacity-70">{zonaNome(cam.zona)}</div> : null}
            {liveOn && det.status === "loading" ? (
              <div className="mt-1 inline-block rounded bg-ink/80 px-1.5 py-0.5 text-brand-yellow">Carregando modelo de visão… 3,2 MB</div>
            ) : null}
            {liveRunning ? (
              <div className="mt-1 inline-flex items-center gap-1 rounded border border-brand-yellow/60 bg-ink/80 px-1.5 py-0.5 text-brand-yellow">
                ⚡ Inferência ao vivo · {fmtNum(det.ms)} ms · {fmtNum(det.fps)} fps
              </div>
            ) : null}
          </div>
          <div className="shrink-0 text-right">
            <div className="tabular-nums">{fmtDateTime(now)}</div>
            <div className="flex items-center justify-end gap-1">
              {night ? <span className="opacity-70">IR</span> : null}
              <span className="animate-blink text-crit">●</span> REC
            </div>
          </div>
        </div>
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0 truncate opacity-80">
            {big ? `${cam.resolucao.replace("x", "×")} · ${cam.fps} fps · H.265 · ` : ""}
            {fmtNum(bitrate, 1)} Mbps
          </div>
          {big && ai ? (
            <div className="shrink-0 rounded border border-foreground/30 bg-ink/60 px-1.5 py-0.5 opacity-90">
              {faceBlur ? "Rostos desfocados · " : ""}Sem reconhecimento facial
            </div>
          ) : null}
        </div>
      </div>

      {degraded ? (
        <div className="absolute inset-x-0 bottom-6 mx-2 rounded border border-warn/60 bg-ink/80 px-2 py-1 text-center text-[10px] text-warn">
          Nitidez 0,42 &lt; 0,55 · chamado aberto pelo Agente Sentinela
        </div>
      ) : null}

      {/* Slider CFTV × AntiF */}
      {comparing ? (
        <>
          <div className="osd-shadow pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 rounded bg-ink/70 px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground" style={{ opacity: sliderPos > 22 ? 1 : 0 }}>
            Seu CFTV hoje
          </div>
          <div className="osd-shadow pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded bg-brand-yellow px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground" style={{ opacity: sliderPos < 78 ? 1 : 0 }}>
            Com AntiF
          </div>
          <div
            className="absolute inset-y-0 z-10 w-8 -translate-x-1/2 cursor-ew-resize touch-none"
            style={{ left: `${sliderPos}%` }}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              drag(e);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 1) drag(e);
            }}
          >
            <div className="mx-auto h-full w-0.5 bg-brand-yellow" />
            <div className="absolute left-1/2 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-brand-yellow bg-ink text-brand-yellow">
              <Columns2 className="h-3.5 w-3.5" />
            </div>
          </div>
        </>
      ) : null}

      {/* Toolbar */}
      {toolbar ? (
        <div
          className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-md border bg-ink/85 p-0.5 font-sans opacity-0 transition-opacity focus-within:opacity-100 group-hover/feed:opacity-100"
          onClick={(e) => e.stopPropagation()}
        >
          <ToolBtn label="Tela cheia" onClick={fullscreen}><Maximize2 className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn label="Capturar snapshot" onClick={snapshot}><CameraIcon className="h-3.5 w-3.5" /></ToolBtn>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Camadas" title="Camadas" className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground">
                <Layers className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" side="top">
              <DropdownMenuLabel className="text-xs">Camadas de IA</DropdownMenuLabel>
              {(Object.keys(LAYER_LABEL) as (keyof FeedLayers)[]).map((k) => (
                <DropdownMenuCheckboxItem key={k} checked={layers[k]} onCheckedChange={(v) => setLayers((l) => ({ ...l, [k]: v }))} onSelect={(e) => e.preventDefault()}>
                  {LAYER_LABEL[k]}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuCheckboxItem checked={faceBlur} onCheckedChange={(v) => engine.setFaceBlur(v)} onSelect={(e) => e.preventDefault()}>
                Desfocar rostos (LGPD)
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ToolBtn label="CFTV × AntiF" active={cmp} onClick={() => setCmp((c) => !c)}><Columns2 className="h-3.5 w-3.5" /></ToolBtn>
          <ToolBtn label="IA real neste tile" active={liveOn} onClick={() => setLiveOn((l) => !l)}><Zap className="h-3.5 w-3.5" /></ToolBtn>
          {cam.id === "CAM-03" ? (
            <>
              <span className="mx-0.5 h-4 w-px bg-border" />
              <ToolBtn label="PTZ: esquerda" onClick={() => setPtz((p) => ({ ...p, z: Math.max(p.z, 1.3), x: Math.min(p.x + 6, 12) }))}><ArrowLeft className="h-3.5 w-3.5" /></ToolBtn>
              <ToolBtn label="PTZ: cima" onClick={() => setPtz((p) => ({ ...p, z: Math.max(p.z, 1.3), y: Math.min(p.y + 6, 12) }))}><ArrowUp className="h-3.5 w-3.5" /></ToolBtn>
              <ToolBtn label="PTZ: baixo" onClick={() => setPtz((p) => ({ ...p, z: Math.max(p.z, 1.3), y: Math.max(p.y - 6, -12) }))}><ArrowDown className="h-3.5 w-3.5" /></ToolBtn>
              <ToolBtn label="PTZ: direita" onClick={() => setPtz((p) => ({ ...p, z: Math.max(p.z, 1.3), x: Math.max(p.x - 6, -12) }))}><ArrowRight className="h-3.5 w-3.5" /></ToolBtn>
              <ToolBtn label="PTZ: aproximar" onClick={() => setPtz((p) => ({ ...p, z: Math.min(p.z + 0.3, 2.5) }))}><Plus className="h-3.5 w-3.5" /></ToolBtn>
              <ToolBtn label="PTZ: afastar" onClick={() => setPtz({ z: 1, x: 0, y: 0 })}><Minus className="h-3.5 w-3.5" /></ToolBtn>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ToolBtn({ label, onClick, active = false, children }: { label: string; onClick: () => void; active?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn("rounded p-1.5 hover:bg-accent hover:text-foreground", active ? "bg-brand-yellow text-primary-foreground hover:bg-brand-yellow hover:text-primary-foreground" : "text-muted-foreground")}
    >
      {children}
    </button>
  );
}

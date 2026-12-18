import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { cameras, kpis, posicoes, replay } from "@/data";
import { DOCA_Y, PLANTA_H, PLANTA_W, PRATELEIRAS, TRILHAS_EXTRA, VAGAS_PATIO, ZONAS_PLANTA, type EntidadeTipo, type Trilha, type ZonaTipo } from "@/data/planta";

export interface TwinFiltros {
  pessoas: boolean;
  empilhadeiras: boolean;
  veiculos: boolean;
}
const TODOS: TwinFiltros = { pessoas: true, empilhadeiras: true, veiculos: true };

function tipoDe(id: string): EntidadeTipo {
  return id.startsWith("empilhadeira") ? "empilhadeira" : id.startsWith("carreta") ? "veiculo" : "pessoa";
}
const TRILHAS: Trilha[] = [
  ...Object.entries(replay.trilhas_gemeo_digital).map(([id, pontos], i) => ({
    id,
    tipo: tipoDe(id),
    pontos,
    periodo: 26 + i * 7,
    fase: i * 0.23,
  })),
  ...TRILHAS_EXTRA,
];

const COR: Record<EntidadeTipo, string> = {
  empilhadeira: "var(--brand-yellow)",
  pessoa: "var(--foreground)",
  veiculo: "var(--info)",
};
const ZONA_FILL: Record<ZonaTipo, string> = {
  galpao: "color-mix(in oklab, var(--panel) 80%, var(--info) 4%)",
  normal: "var(--panel-2)",
  restrita: "color-mix(in oklab, var(--panel-2) 78%, var(--brand-red) 22%)",
  fria: "color-mix(in oklab, var(--panel-2) 78%, var(--info) 22%)",
  externa: "color-mix(in oklab, var(--panel) 70%, var(--ink) 30%)",
};
const ZONA_STROKE: Record<ZonaTipo, string> = {
  galpao: "color-mix(in oklab, var(--border) 50%, var(--info) 30%)",
  normal: "var(--border)",
  restrita: "var(--brand-red)",
  fria: "var(--info)",
  externa: "var(--border)",
};

function pontoEm(pontos: [number, number][], p: number): [number, number] {
  const first = pontos[0];
  if (!first) return [0, 0];
  const segs: number[] = [];
  let total = 0;
  for (let i = 1; i < pontos.length; i += 1) {
    const a = pontos[i - 1];
    const b = pontos[i];
    const d = a && b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0;
    segs.push(d);
    total += d;
  }
  let alvo = Math.min(1, Math.max(0, p)) * total;
  for (let i = 0; i < segs.length; i += 1) {
    const d = segs[i] ?? 0;
    const a = pontos[i];
    const b = pontos[i + 1];
    if (a && b && alvo <= d) {
      const k = d === 0 ? 0 : alvo / d;
      return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    }
    alvo -= d;
  }
  return pontos[pontos.length - 1] ?? first;
}
const pingPong = (v: number): number => {
  const f = ((v % 2) + 2) % 2;
  return f <= 1 ? f : 2 - f;
};

function cone(x: number, y: number, ang: number): string {
  const r = 70;
  const a1 = ((ang - 28) * Math.PI) / 180;
  const a2 = ((ang + 28) * Math.PI) / 180;
  return `M${x},${y} L${x + r * Math.cos(a1)},${y + r * Math.sin(a1)} A${r},${r} 0 0 1 ${x + r * Math.cos(a2)},${y + r * Math.sin(a2)} Z`;
}

const heat = kpis.heatmap_zona_hora;
const HEAT_TOTAL: Record<string, number> = {};
heat.zonas.forEach((z, i) => {
  HEAT_TOTAL[z] = (heat.valores[i] ?? []).reduce((a, b) => a + b, 0);
});
const HEAT_MAX = Math.max(1, ...Object.values(HEAT_TOTAL));

export function DigitalTwin({
  iso = true,
  heatmap = false,
  filtros = TODOS,
  className,
  replayP = null,
  pings = [],
  onCamera,
  cones = true,
  labels = true,
}: {
  iso?: boolean;
  heatmap?: boolean;
  filtros?: TwinFiltros;
  className?: string;
  /** Progresso do replay noturno (0–1). Nulo = ao vivo. */
  replayP?: number | null;
  pings?: string[];
  onCamera?: (id: string, rect: DOMRect) => void;
  cones?: boolean;
  labels?: boolean;
}) {
  const [t, setT] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setT(performance.now() / 1000), 66);
    return () => clearInterval(id);
  }, []);

  const k = iso ? 0.7 : 0;
  const entidades = useMemo(
    () =>
      TRILHAS.filter((tr) =>
        tr.tipo === "pessoa" ? filtros.pessoas : tr.tipo === "empilhadeira" ? filtros.empilhadeiras : filtros.veiculos,
      ),
    [filtros.pessoas, filtros.empilhadeiras, filtros.veiculos],
  );

  return (
    <div className={cn("relative aspect-[1200/760] w-full overflow-hidden", className)} style={{ perspective: 1800 }}>
      <div
        className="absolute inset-0"
        style={{
          transform: iso ? "rotateX(55deg) rotateZ(-45deg) scale(0.78)" : "none",
          transition: "transform 900ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      >
        <svg viewBox={`0 0 ${PLANTA_W} ${PLANTA_H}`} className="h-full w-full overflow-visible" role="img" aria-label="Planta ilustrativa do CD">
          <defs>
            <pattern id="twin-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M40 0H0V40" fill="none" stroke="var(--border)" strokeOpacity="0.35" strokeWidth="1" />
            </pattern>
            <filter id="twin-heat" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="32" />
            </filter>
            <filter id="twin-shadow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>
          <rect x="0" y="0" width={PLANTA_W} height={PLANTA_H} rx="14" fill="var(--panel)" />
          <rect x="0" y="0" width={PLANTA_W} height={PLANTA_H} rx="14" fill="url(#twin-grid)" />
          <rect x="20" y="20" width={PLANTA_W - 40} height={PLANTA_H - 40} rx="10" fill="none" stroke="var(--border)" strokeDasharray="6 6" />

          {ZONAS_PLANTA.map((z) => {
            const o = z.altura * k;
            return (
              <g key={z.id}>
                <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="5" fill={ZONA_FILL[z.tipo]} stroke={ZONA_STROKE[z.tipo]} strokeWidth="1.5" />
                {o > 0 ? (
                  <g fill={ZONA_STROKE[z.tipo]} fillOpacity="0.28" stroke={ZONA_STROKE[z.tipo]} strokeOpacity="0.5" strokeWidth="0.8">
                    <polygon points={`${z.x},${z.y} ${z.x},${z.y + z.h} ${z.x + o},${z.y + z.h - o} ${z.x + o},${z.y - o}`} />
                    <polygon points={`${z.x},${z.y} ${z.x + z.w},${z.y} ${z.x + z.w + o},${z.y - o} ${z.x + o},${z.y - o}`} />
                  </g>
                ) : null}
                {labels ? (
                  <>
                    <text x={z.x + 10} y={z.y + 20} fontSize="12" fontWeight="700" letterSpacing="0.5" fill="var(--muted-foreground)">
                      {z.titulo}
                    </text>
                    {z.sub ? (
                      <text x={z.x + 10} y={z.y + 35} fontSize="10.5" fill="var(--dim)">
                        {z.sub}
                      </text>
                    ) : null}
                  </>
                ) : null}
              </g>
            );
          })}
          {PRATELEIRAS.map((p) => (
            <rect key={`${p.x}-${p.y}`} x={p.x} y={p.y} width={p.w} height={p.h} fill="var(--accent)" stroke="var(--border)" />
          ))}
          {VAGAS_PATIO.map((v) => (
            <rect key={v.y} x={v.x} y={v.y} width="120" height="34" rx="3" fill="var(--accent)" stroke="var(--border)" />
          ))}
          {Object.entries(DOCA_Y).map(([d, y]) => {
            const exp = Number(d.slice(1)) >= 4;
            return (
              <g key={d}>
                <rect x="262" y={y - 14} width="14" height="28" fill={exp ? "var(--brand-red)" : "var(--brand-yellow)"} />
                <text x="248" y={y + 4} fontSize="10" textAnchor="end" fill={exp ? "var(--brand-red)" : "var(--brand-yellow)"}>
                  {d}
                </text>
              </g>
            );
          })}

          {heatmap ? (
            <g filter="url(#twin-heat)" opacity="0.7">
              {ZONAS_PLANTA.filter((z) => z.zona && z.tipo !== "galpao").map((z) => {
                const v = (HEAT_TOTAL[z.zona ?? ""] ?? 0) / HEAT_MAX;
                return (
                  <circle
                    key={z.id}
                    cx={z.x + z.w / 2}
                    cy={z.y + z.h / 2}
                    r={30 + v * 70}
                    fill={v > 0.75 ? "var(--crit)" : v > 0.5 ? "var(--warn)" : "var(--ok)"}
                    fillOpacity={0.35 + v * 0.5}
                  />
                );
              })}
            </g>
          ) : null}

          {/* Entidades em movimento, com rastro que esmaece */}
          {entidades.map((tr) => {
            const base = replayP === null ? t / tr.periodo + tr.fase : replayP * 7 + tr.fase;
            const [x, y] = pontoEm(tr.pontos, pingPong(base));
            const c = COR[tr.tipo];
            const r = tr.tipo === "veiculo" ? 9 : tr.tipo === "empilhadeira" ? 7 : 5;
            return (
              <g key={tr.id}>
                {Array.from({ length: 9 }, (_, i) => {
                  const [tx, ty] = pontoEm(tr.pontos, pingPong(base - (i + 1) * 0.012));
                  return <circle key={i} cx={tx} cy={ty} r={r * 0.55} fill={c} fillOpacity={0.42 - i * 0.045} />;
                })}
                <ellipse cx={x + 2} cy={y + 3} rx={r + 2} ry={r} fill="var(--ink)" fillOpacity="0.6" filter="url(#twin-shadow)" />
                <circle cx={x - 3 * k} cy={y - 3 * k} r={r} fill={c} stroke="var(--ink)" strokeWidth="1.5" />
              </g>
            );
          })}

          {/* Câmeras */}
          {cameras.map((cam) => {
            const p = posicoes[cam.id];
            if (!p) return null;
            const c = cam.status === "degradada" ? "var(--warn)" : "var(--ok)";
            const ping = pings.includes(cam.id);
            return (
              <g
                key={cam.id}
                className={onCamera ? "cursor-pointer" : undefined}
                onClick={onCamera ? (e) => onCamera(cam.id, e.currentTarget.getBoundingClientRect()) : undefined}
              >
                {cones ? <path d={cone(p.x, p.y, p.angulo_graus)} fill={c} fillOpacity="0.1" stroke={c} strokeOpacity="0.35" /> : null}
                {ping ? (
                  <>
                    <circle cx={p.x} cy={p.y} r="16" fill="none" stroke="var(--crit)" strokeWidth="3" className="animate-ping-ring" />
                    <circle cx={p.x} cy={p.y} r="13" fill="var(--crit)" fillOpacity="0.35" />
                  </>
                ) : null}
                <circle cx={p.x} cy={p.y} r="9" fill="var(--ink)" stroke={ping ? "var(--crit)" : c} strokeWidth="2.5" />
                <circle cx={p.x} cy={p.y} r="3.5" fill={ping ? "var(--crit)" : c} />
                {labels ? (
                  <text x={p.x} y={p.y - 14} fontSize="10" fontWeight="700" textAnchor="middle" fill="var(--foreground)">
                    {cam.id.slice(4)}
                  </text>
                ) : null}
                <title>{`${cam.id} · ${cam.nome}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function TwinLegenda() {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
      {(
        [
          ["Empilhadeiras", "var(--brand-yellow)"],
          ["Pessoas", "var(--foreground)"],
          ["Veículos", "var(--info)"],
          ["Câmera online", "var(--ok)"],
          ["Câmera degradada", "var(--warn)"],
        ] as const
      ).map(([l, c]) => (
        <span key={l} className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c }} />
          {l}
        </span>
      ))}
    </div>
  );
}

import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ComposedChart, Line, ReferenceArea, ReferenceDot, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import { cameras, kpis, skuDe, zonaNome, type CruzamentoErp, type Evento, type Telemetria } from "@/data";
import { useNow, useOcorrencias } from "@/sim/engine";
import { PLANOS, ROI_PADRAO, calcularRoi, type Plano } from "@/lib/roi";
import { fmtBRL, fmtNum, hourOf, relTime } from "@/lib/format";
import { Slider } from "@/components/ui/slider";
import { FrameThumb } from "./FrameThumb";
import { SEV_VAR, SevBadge, StatusBadge } from "./kit";

const AXIS = { fontSize: 10, fill: "var(--dim)" } as const;
const TOOLTIP_STYLE = {
  backgroundColor: "var(--panel-2)",
  border: "1px solid var(--border)",
  borderRadius: 6,
  fontSize: 11,
  color: "var(--foreground)",
} as const;

const camVideo = (id: string): string => cameras.find((c) => c.id === id)?.video ?? "galpao_industrial";

/** Feed de alertas em tempo real. */
export function AlertFeed({ limit = 12, className }: { limit?: number; className?: string }) {
  const ocs = useOcorrencias();
  const now = useNow(1000);
  const lista = useMemo(
    () => [...ocs].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, limit),
    [ocs, limit],
  );
  return (
    <ul className={cn("flex flex-col gap-1.5", className)}>
      {lista.map((e) => {
        const ts = Date.parse(e.timestamp);
        const recente = now - ts < 90000;
        return (
          <li key={e.id} className={recente ? "animate-slide-in" : undefined}>
            <Link
              to="/ocorrencias"
              search={{ oc: e.id }}
              className={cn(
                "grid grid-cols-[72px_minmax(0,1fr)] gap-2 rounded-md border bg-panel-2 p-1.5 hover:border-muted-foreground",
                e.severidade === "crítica" && e.status !== "descartado" && "animate-pulse-crit border-sev-critica",
              )}
              style={{ borderLeftColor: SEV_VAR[e.severidade], borderLeftWidth: 3 }}
            >
              <FrameThumb videoKey={camVideo(e.camera)} t={2 + (Number(e.id.slice(-2)) % 7)} mono />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <SevBadge sev={e.severidade} />
                  <span className="font-mono text-[10px] text-muted-foreground">{e.camera}</span>
                  <span className="ml-auto shrink-0 font-mono text-[10px] text-dim">{relTime(ts, now)}</span>
                </div>
                <div className="mt-0.5 line-clamp-2 text-xs leading-snug">{e.titulo}</div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Cruzamento ERP/WMS: faturado × lido no WMS × contado pela IA. `reveal` revela os números um a um. */
export function ErpCross({ c, reveal = 9, className }: { c: CruzamentoErp; reveal?: number; className?: string }) {
  const sku = skuDe(c.sku);
  const cells: { label: string; value: string; tone?: string }[] = [
    { label: "Faturado (NF)", value: fmtNum(c.faturado) },
    { label: "Lido no WMS", value: fmtNum(c.separado_wms) },
    { label: "Contado pela IA", value: fmtNum(c.contado_ia_doca), tone: "var(--brand-yellow)" },
    { label: "Divergência", value: `+${fmtNum(c.divergencia)}`, tone: "var(--crit)" },
    { label: "Valor divergente", value: fmtBRL(c.valor_divergente), tone: "var(--crit)" },
  ];
  return (
    <div className={cn("rounded-lg border bg-panel-2 p-3", className)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-muted-foreground">
        <span>
          Pedido <b className="text-foreground">{c.pedido}</b>
        </span>
        <span>
          NF <b className="text-foreground">{c.nf}</b>
        </span>
        <span className="font-sans">{sku?.descricao ?? `SKU ${c.sku}`}</span>
        <span className="font-sans text-dim">{c.cliente}</span>
      </div>
      <div className="mt-2 grid grid-cols-5 gap-2">
        {cells.map((cell, i) => (
          <div
            key={cell.label}
            className={cn("rounded-md border bg-panel px-2 py-2 text-center transition-all duration-500", i < reveal ? "opacity-100" : "opacity-15", i === reveal - 1 && reveal < 9 && "scale-105 border-brand-yellow")}
            style={i >= 3 && i < reveal ? { borderColor: "var(--crit)" } : undefined}
          >
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{cell.label}</div>
            <div className="mt-0.5 font-mono text-2xl font-semibold tabular-nums" style={cell.tone ? { color: cell.tone } : undefined}>
              {i < reveal ? cell.value : "—"}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Temperatura da câmara com a faixa de porta aberta sombreada, limite −12 °C e pico anotado. */
export function ColdChart({ telemetria, progress = 1, height = 220 }: { telemetria: Telemetria[]; progress?: number; height?: number }) {
  const data = useMemo(() => telemetria.slice(0, Math.max(2, Math.ceil(telemetria.length * progress))), [telemetria, progress]);
  const abre = telemetria.find((t) => t.porta === "aberta")?.hora;
  const aberta = telemetria.filter((t) => t.porta === "aberta");
  const fecha = aberta[aberta.length - 1]?.hora;
  const pico = telemetria.reduce<Telemetria | null>((m, t) => (!m || t.temp_c > m.temp_c ? t : m), null);
  const visto = (h: string | undefined): h is string => !!h && data.some((d) => d.hora === h);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 14, right: 12, bottom: 0, left: -18 }}>
        <CartesianGrid stroke="var(--border)" strokeOpacity={0.5} vertical={false} />
        <XAxis dataKey="hora" tick={AXIS} interval={5} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
        <YAxis domain={[-20, -6]} ticks={[-18, -15, -12, -9]} tick={AXIS} tickLine={false} axisLine={false} unit="°" />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number) => [`${fmtNum(v, 1)} °C`, "Temperatura"]} />
        {visto(abre) ? (
          <ReferenceArea x1={abre} x2={visto(fecha) ? fecha : (data[data.length - 1]?.hora ?? abre)} fill="var(--sev-alta)" fillOpacity={0.14} label={{ value: "Porta aberta · 11 min", position: "insideTop", fill: "var(--sev-alta)", fontSize: 10 }} />
        ) : null}
        <ReferenceLine y={-12} stroke="var(--crit)" strokeDasharray="5 4" label={{ value: "Limite −12 °C", position: "insideTopRight", fill: "var(--crit)", fontSize: 10 }} />
        <Area type="monotone" dataKey="temp_c" stroke="none" fill="var(--info)" fillOpacity={0.1} isAnimationActive={false} />
        <Line type="monotone" dataKey="temp_c" stroke="var(--info)" strokeWidth={2} dot={false} isAnimationActive={false} />
        {pico && visto(pico.hora) ? (
          <ReferenceDot x={pico.hora} y={pico.temp_c} r={5} fill="var(--crit)" stroke="var(--foreground)" label={{ value: "Pico −9,1 °C", position: "top", fill: "var(--foreground)", fontSize: 11, fontWeight: 600 }} />
        ) : null}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

export function LossChart({ height = 180 }: { height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={kpis.serie_30d} margin={{ top: 6, right: 8, bottom: 0, left: -14 }}>
        <CartesianGrid stroke="var(--border)" strokeOpacity={0.5} vertical={false} />
        <XAxis dataKey="dia" tick={AXIS} interval={4} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} />
        <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number, n: string) => [fmtBRL(v, 0), n === "perda_estimada" ? "Perda estimada" : "Perda evitada"]} />
        <Area type="monotone" dataKey="perda_estimada" stroke="var(--crit)" fill="var(--crit)" fillOpacity={0.12} strokeWidth={1.5} />
        <Area type="monotone" dataKey="perda_evitada" stroke="var(--ok)" fill="var(--ok)" fillOpacity={0.18} strokeWidth={1.5} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function HeatmapGrid() {
  const h = kpis.heatmap_zona_hora;
  const max = Math.max(1, ...h.valores.flat());
  const horaAtual = hourOf(useNow(60000));
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[520px] gap-px text-[9px]" style={{ gridTemplateColumns: "108px repeat(24, minmax(0, 1fr))" }}>
        <div />
        {h.horas.map((hr) => (
          <div key={hr} className="text-center font-mono text-dim">
            {String(hr).padStart(2, "0")}
          </div>
        ))}
        {h.zonas.map((z, zi) => (
          <div key={z} className="contents">
            <div className="truncate pr-1 text-[10px] text-muted-foreground" title={zonaNome(z)}>
              {zonaNome(z).split(" (")[0]?.split(" — ")[0]}
            </div>
            {h.horas.map((hr, hi) => {
              const v = h.valores[zi]?.[hi] ?? 0;
              return (
                <div
                  key={hr}
                  title={`${zonaNome(z)} · ${String(hr).padStart(2, "0")}h · ${v} alertas`}
                  className={cn("h-4 rounded-[2px]", horaAtual === hr && "ring-1 ring-foreground/40")}
                  style={{ backgroundColor: v === 0 ? "var(--panel-2)" : `color-mix(in oklab, var(--crit) ${Math.round(12 + (v / max) * 88)}%, var(--panel-2))` }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Simulador de ROI com os planos da proposta. */
export function RoiPanel({ compact = false }: { compact?: boolean }) {
  const [planoId, setPlanoId] = useState<Plano["id"]>("operacao");
  const [perda, setPerda] = useState<number>(ROI_PADRAO.perdaMensal);
  const [red, setRed] = useState<number>(ROI_PADRAO.reducao);
  const plano = PLANOS.find((p) => p.id === planoId) ?? PLANOS[1];
  if (!plano) return null;
  const r = calcularRoi(plano, perda, red);
  const barras = [
    { nome: "Economia anual", valor: r.economiaAnual, cor: "var(--ok)" },
    { nome: "Investimento 1º ano", valor: r.investimentoAno1, cor: "var(--info)" },
    { nome: "Benefício líquido", valor: Math.max(0, r.beneficioLiquido), cor: "var(--brand-yellow)" },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {PLANOS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPlanoId(p.id)}
            className={cn("rounded-lg border bg-panel-2 p-3 text-left transition-colors hover:border-muted-foreground", p.id === planoId && "border-brand-yellow bg-accent")}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{p.nome}</span>
              {p.recomendado ? <span className="rounded bg-brand-yellow px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary-foreground">Recomendado</span> : null}
            </div>
            <div className="text-[11px] text-muted-foreground">até {p.cameras} câmeras</div>
            <div className="mt-1.5 font-mono text-sm tabular-nums">
              {fmtBRL(p.implantacao, 0)} <span className="text-dim">+</span> {fmtBRL(p.mensalidade, 0)}
              <span className="text-dim">/mês</span>
            </div>
          </button>
        ))}
      </div>
      <div className={cn("grid gap-3", compact ? "grid-cols-2" : "grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]")}>
        <div className="flex flex-col gap-4 rounded-lg border bg-panel-2 p-3">
          <label className="flex flex-col gap-2 text-xs text-muted-foreground">
            <span className="flex justify-between">
              Perda mensal estimada hoje <b className="font-mono text-foreground">{fmtBRL(perda, 0)}</b>
            </span>
            <Slider aria-label="Perda mensal estimada" min={5000} max={150000} step={1000} value={[perda]} onValueChange={(v) => setPerda(v[0] ?? perda)} />
          </label>
          <label className="flex flex-col gap-2 text-xs text-muted-foreground">
            <span className="flex justify-between">
              Redução hipotética <b className="font-mono text-foreground">{fmtNum(red * 100)}%</b>
            </span>
            <Slider aria-label="Redução hipotética" min={5} max={60} step={1} value={[Math.round(red * 100)]} onValueChange={(v) => setRed((v[0] ?? 35) / 100)} />
          </label>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <Res label="Economia anual" value={fmtBRL(r.economiaAnual, 0)} tone="var(--ok)" />
            <Res label="Investimento no 1º ano" value={fmtBRL(r.investimentoAno1, 0)} />
            <Res label="Benefício líquido" value={fmtBRL(r.beneficioLiquido, 0)} tone={r.beneficioLiquido >= 0 ? "var(--brand-yellow)" : "var(--crit)"} />
            <Res label="Retorno da implantação" value={r.paybackMeses ? `${r.paybackMeses} meses` : "não se paga"} />
          </div>
        </div>
        <div className="rounded-lg border bg-panel-2 p-3">
          <ResponsiveContainer width="100%" height={compact ? 170 : 210}>
            <BarChart data={barras} margin={{ top: 8, right: 8, bottom: 0, left: -6 }}>
              <CartesianGrid stroke="var(--border)" strokeOpacity={0.5} vertical={false} />
              <XAxis dataKey="nome" tick={AXIS} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${fmtNum(v / 1000)}k`} />
              <Tooltip cursor={{ fill: "var(--accent)" }} contentStyle={TOOLTIP_STYLE} formatter={(v: number) => [fmtBRL(v, 0), "Valor"]} />
              <Bar dataKey="valor" radius={[4, 4, 0, 0]} shape={(p: unknown) => <RoiBar {...(p as BarShape)} />} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <p className="rounded-md border border-warn/40 bg-warn/10 px-3 py-1.5 text-[11px] text-warn">
        Simulação ilustrativa, não representa garantia de resultado. A economia efetiva depende do diagnóstico e da validação operacional.
      </p>
    </div>
  );
}

interface BarShape {
  x: number;
  y: number;
  width: number;
  height: number;
  payload: { cor: string };
}
function RoiBar({ x, y, width, height, payload }: BarShape) {
  return <rect x={x} y={y} width={width} height={Math.max(0, height)} rx={4} fill={payload.cor} fillOpacity={0.85} />;
}

function Res({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-md border bg-panel px-2 py-1.5">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="font-mono text-base font-semibold tabular-nums" style={tone ? { color: tone } : undefined}>
        {value}
      </div>
    </div>
  );
}

export function CasoCard({ oc }: { oc: Evento }) {
  return (
    <Link to="/ocorrencias" search={{ oc: oc.id }} className="grid grid-cols-[96px_minmax(0,1fr)] gap-2.5 rounded-lg border bg-panel-2 p-2 hover:border-muted-foreground">
      <FrameThumb videoKey={camVideo(oc.camera)} t={6} mono box={{ x: 0.34, y: 0.28, w: 0.3, h: 0.5, color: SEV_VAR[oc.severidade] }} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[11px] font-semibold">{oc.id}</span>
          <SevBadge sev={oc.severidade} />
          <StatusBadge status={oc.status} />
        </div>
        <div className="mt-1 line-clamp-2 text-xs leading-snug">{oc.titulo}</div>
        <div className="mt-0.5 font-mono text-[10px] text-dim">
          {oc.camera} · {oc.estoque_em_risco ? `${oc.estoque_em_risco.valor} em risco` : fmtBRL(oc.valor_estimado)}
        </div>
      </div>
    </Link>
  );
}

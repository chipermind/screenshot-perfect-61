import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { STATUS_LABEL, type Severidade, type StatusOc } from "@/data";

export const SEV_VAR: Record<Severidade, string> = {
  crítica: "var(--sev-critica)",
  alta: "var(--sev-alta)",
  média: "var(--sev-media)",
  baixa: "var(--sev-baixa)",
};
const STATUS_VAR: Record<StatusOc, string> = {
  novo: "var(--info)",
  em_analise: "var(--warn)",
  confirmado: "var(--crit)",
  descartado: "var(--dim)",
};

export function Panel({
  title,
  right,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col rounded-lg border bg-panel", className)}>
      {title ? (
        <header className="flex items-center justify-between gap-3 border-b px-3 py-2">
          <h2 className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            {title}
          </h2>
          {right ? <div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">{right}</div> : null}
        </header>
      ) : null}
      <div className={cn("min-h-0 flex-1 p-3", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Chip({ color, children, className }: { color: string; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
        className,
      )}
      style={{
        color,
        borderColor: `color-mix(in oklab, ${color} 45%, transparent)`,
        backgroundColor: `color-mix(in oklab, ${color} 12%, transparent)`,
      }}
    >
      {children}
    </span>
  );
}

export function SevBadge({ sev }: { sev: Severidade }) {
  return <Chip color={SEV_VAR[sev]}>{sev}</Chip>;
}
export function StatusBadge({ status }: { status: StatusOc }) {
  return <Chip color={STATUS_VAR[status]}>{STATUS_LABEL[status]}</Chip>;
}

export function Kpi({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border bg-panel px-3 py-2.5">
      <div className="truncate text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{label}</div>
      <div className="mt-1 truncate font-mono text-xl font-semibold tabular-nums" style={tone ? { color: tone } : undefined}>
        {value}
      </div>
      {hint ? <div className="mt-0.5 truncate text-[11px] text-dim">{hint}</div> : null}
    </div>
  );
}

export function PageTitle({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
        {sub ? <p className="text-xs text-muted-foreground">{sub}</p> : null}
      </div>
      {right ? <div className="flex shrink-0 flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

/** Aviso de fronteira demo × real, exigido em toda ação simulada. */
export const SIM = "(simulação)";

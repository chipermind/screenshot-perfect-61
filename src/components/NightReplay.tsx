import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { replay, tipoLabel, type Marco } from "@/data";
import { engine, useEngine } from "@/sim/engine";
import { Button } from "@/components/ui/button";
import { DigitalTwin } from "./DigitalTwin";

const INICIO_MIN = 22 * 60;
const JANELA_MIN = 8 * 60;

function minutosDesdeInicio(hora: string): number {
  const [h, m] = hora.split(":");
  const total = Number(h ?? 0) * 60 + Number(m ?? 0);
  return (total < 12 * 60 ? total + 24 * 60 : total) - INICIO_MIN;
}
const MARCOS: (Marco & { min: number })[] = replay.marcos.map((m) => ({ ...m, min: minutosDesdeInicio(m.hora) }));
const RELEVANTE = new Set(["PORTA_CAMARA_ABERTA", "ACESSO_FORA_TURNO", "PERMANENCIA_ANOMALA", "MOVIMENTO_FORA_ROTA", "VEICULO_PARADO"]);

function relogio(min: number): string {
  const total = (INICIO_MIN + Math.floor(min)) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** "A noite passada em 60 segundos": replay acelerado de 22:00 a 06:00 no gêmeo digital. */
export function NightReplayView({ duration, paused = false, className }: { duration: number; paused?: boolean; className?: string }) {
  const [p, setP] = useState(0);
  const [run, setRun] = useState(0);
  const acc = useRef(0);
  useEffect(() => {
    acc.current = 0;
    setP(0);
  }, [run, duration]);
  useEffect(() => {
    if (paused) return;
    let last = performance.now();
    const id = setInterval(() => {
      const n = performance.now();
      acc.current += n - last;
      last = n;
      setP(Math.min(1, acc.current / (duration * 1000)));
    }, 50);
    return () => clearInterval(id);
  }, [duration, paused, run]);

  const min = p * JANELA_MIN;
  const vistos = useMemo(() => MARCOS.filter((m) => m.min <= min), [min]);
  const pings = useMemo(() => MARCOS.filter((m) => m.min <= min && min - m.min < 28).map((m) => m.camera), [min]);
  const fim = p >= 1;

  return (
    <div className={cn("flex h-full min-h-0 flex-col gap-3", className)}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">A noite passada em {duration} segundos</div>
          <div className="text-xs text-dim">
            {replay.inicio} → {replay.fim} · 3º turno
          </div>
        </div>
        <div className="font-mono text-5xl font-semibold tabular-nums text-brand-yellow">{relogio(min)}</div>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-secondary">
        <div className="h-full bg-brand-yellow" style={{ width: `${p * 100}%` }} />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_340px] gap-3">
        <div className="flex min-h-0 items-center justify-center overflow-hidden rounded-lg border bg-panel">
          <DigitalTwin replayP={p} pings={pings} className="max-h-full" />
        </div>
        <div className="flex min-h-0 flex-col gap-2 overflow-hidden">
          {fim ? (
            <div className="animate-rise rounded-lg border border-brand-yellow/60 bg-panel-2 p-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-yellow">Resumo da madrugada</div>
              <p className="mt-1 text-sm font-semibold leading-snug">
                10 eventos · 2 escalados · 1 confirmado · R$ 1.238,70 para validar · nenhuma câmera offline.
              </p>
              <Button size="sm" variant="secondary" className="mt-2" onClick={() => setRun((r) => r + 1)}>
                <RotateCcw className="h-3.5 w-3.5" /> Rever
              </Button>
            </div>
          ) : null}
          <div className="flex min-h-0 flex-1 flex-col-reverse justify-end gap-1.5 overflow-hidden">
            {vistos.map((m) => {
              const rel = RELEVANTE.has(m.tipo);
              return (
                <div
                  key={m.hora}
                  className={cn("animate-slide-in rounded-md border bg-panel px-2.5 py-1.5", rel && "border-l-2 border-l-sev-alta")}
                >
                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                    <span className="font-mono font-semibold text-foreground">{m.hora}</span>
                    <span className="font-mono">{m.camera}</span>
                    <span className="ml-auto truncate uppercase tracking-wide">{tipoLabel(m.tipo)}</span>
                  </div>
                  <div className="text-xs leading-snug">{m.descricao}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function NightReplayOverlay() {
  const r = useEngine((s) => s.replay);
  const pres = useEngine((s) => s.pres.active);
  if (!r || pres) return null;
  return (
    <div className="fixed inset-0 z-50 bg-background p-5">
      <button
        type="button"
        aria-label="Fechar replay"
        onClick={() => engine.closeReplay()}
        className="absolute right-4 top-4 z-10 rounded-md border bg-panel p-1.5 text-muted-foreground hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
      <NightReplayView duration={r.duration} className="pr-10" />
    </div>
  );
}

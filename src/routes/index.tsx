import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Columns2, Moon, Smartphone } from "lucide-react";
import { cameras, eventos, kpis } from "@/data";
import { KPI_ITEMS } from "@/data/kpiView";
import { useConfig } from "@/config/formaggio";
import { engine, useEngine, useNow } from "@/sim/engine";
import { pageHead } from "@/lib/head";
import { fmtNum } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { turnoAtualLabel } from "@/components/Boot";
import { CameraFeed } from "@/components/CameraFeed";
import { DigitalTwin } from "@/components/DigitalTwin";
import { Odometer } from "@/components/Odometer";
import { AlertFeed, CasoCard, HeatmapGrid, LossChart } from "@/components/widgets";
import { Kpi, Panel } from "@/components/kit";

export const Route = createFileRoute("/")({
  head: () => pageHead("HUB", "Central de inteligência do CD: câmeras ao vivo, alertas em tempo real e valor protegido no dia."),
  component: Hub,
});

// Zonas de maior risco primeiro (expedição, câmaras, alto valor, conferência).
const RISCO = ["CAM-08", "CAM-07", "CAM-09", "CAM-14", "CAM-12", "CAM-11", "CAM-17", "CAM-15", "CAM-01", "CAM-05", "CAM-10", "CAM-18", "CAM-04", "CAM-19", "CAM-02", "CAM-20"];
const GRIDS = [2, 3, 4] as const;

function Hub() {
  const cfg = useConfig();
  const navigate = useNavigate();
  const extra = useEngine((s) => s.extraCams);
  const now = useNow(30000);
  const [grid, setGrid] = useState<(typeof GRIDS)[number]>(3);
  const [cmp, setCmp] = useState(false);
  const ordenadas = [...extra, ...RISCO.flatMap((id) => cameras.find((c) => c.id === id) ?? [])];
  const tiles = ordenadas.slice(0, grid * grid);
  const cam08 = cameras.find((c) => c.id === "CAM-08");

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight">
            {cfg.usuario.saudacao} · {cfg.cliente.nomeCurto}
          </h1>
          <p className="text-xs text-muted-foreground">
            {turnoAtualLabel(now)} · {kpis.cadeia_fria_ok}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          <Button size="sm" variant="secondary" onClick={() => engine.openReplay(60)}>
            <Moon className="h-3.5 w-3.5" /> A noite passada em 60 s
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setCmp(true)}>
            <Columns2 className="h-3.5 w-3.5" /> CFTV × AntiF
          </Button>
          <Button size="sm" variant="secondary" onClick={() => engine.pushScriptedPhone(0)}>
            <Smartphone className="h-3.5 w-3.5" /> Alerta no celular
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,2fr)] gap-3">
        <div className="rounded-lg border border-brand-yellow/40 bg-panel px-4 py-3">
          <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground">R$ protegidos hoje</div>
          <Odometer className="mt-1 text-4xl text-brand-yellow" />
          <div className="mt-2 text-[11px] leading-relaxed text-dim">
            Estoque sob monitoramento: {kpis.estoque_monitorado_rs} · {fmtNum(kpis.horas_de_video_analisadas_24h)} h de vídeo analisadas nas últimas 24 h ·{" "}
            {fmtNum(kpis.eventos_descartados_automaticamente_24h)} eventos descartados automaticamente
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {KPI_ITEMS.map((k) => (
            <Kpi key={k.label} label={k.label} value={k.value} hint={k.hint} {...(k.tone ? { tone: k.tone } : {})} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-3">
        <Panel
          title="Mosaico ao vivo · zonas de maior risco"
          bodyClassName="p-2"
          right={
            <div className="flex gap-0.5">
              {GRIDS.map((g) => (
                <button key={g} type="button" onClick={() => setGrid(g)} className={cn("rounded px-1.5 py-0.5 font-mono text-[10px]", g === grid ? "bg-brand-yellow text-primary-foreground" : "hover:bg-accent")}>
                  {g}×{g}
                </button>
              ))}
            </div>
          }
        >
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${grid}, minmax(0, 1fr))` }}>
            {tiles.map((c) => (
              <CameraFeed key={c.id} cam={c} onOpen={() => void navigate({ to: "/cameras", search: { cam: c.id } })} />
            ))}
          </div>
        </Panel>
        <Panel title="Alertas em tempo real" right={<span className="text-crit"><span className="animate-blink">●</span> ao vivo</span>} bodyClassName="p-2 overflow-y-auto max-h-[640px]">
          <AlertFeed limit={14} />
        </Panel>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Panel title="Gêmeo digital" right={<Link to="/gemeo" className="hover:text-foreground">abrir →</Link>} bodyClassName="p-1">
          <DigitalTwin iso={false} labels={false} cones={false} />
        </Panel>
        <Panel title="Alertas por zona × hora (14 dias)">
          <HeatmapGrid />
        </Panel>
        <Panel title="Perda estimada × evitada · 30 dias" right={<span>R$</span>}>
          <LossChart />
        </Panel>
      </div>

      <Panel title="Casos em destaque">
        <div className="grid grid-cols-2 gap-2">
          {eventos.slice(0, 2).map((oc) => (
            <CasoCard key={oc.id} oc={oc} />
          ))}
        </div>
      </Panel>

      <Dialog open={cmp} onOpenChange={setCmp}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>CFTV comum × AntiF</DialogTitle>
            <DialogDescription>As mesmas câmeras que vocês já têm. A diferença é quem está olhando. Arraste a barra.</DialogDescription>
          </DialogHeader>
          {cam08 && cmp ? <CameraFeed cam={cam08} compare priority toolbar={false} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

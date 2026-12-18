import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Moon, X } from "lucide-react";
import { cameras, eventos, tipoLabel } from "@/data";
import { engine } from "@/sim/engine";
import { pageHead } from "@/lib/head";
import { fmtDateShort, fmtTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { CameraFeed } from "@/components/CameraFeed";
import { DigitalTwin, TwinLegenda, type TwinFiltros } from "@/components/DigitalTwin";
import { PageTitle, Panel, SevBadge } from "@/components/kit";

export const Route = createFileRoute("/gemeo")({
  head: () => pageHead("Gêmeo digital", "Planta do CD em 2.5D com pessoas, empilhadeiras e veículos em movimento, heatmap e replay da noite."),
  component: Gemeo,
});

const FIM = Date.parse("2026-12-18T08:20:00-03:00");
const DIA = 24 * 3600 * 1000;
const ULT24 = eventos.filter((e) => FIM - Date.parse(e.timestamp) < DIA && FIM >= Date.parse(e.timestamp));

function Gemeo() {
  const [iso, setIso] = useState(true);
  const [heat, setHeat] = useState(false);
  const [f, setF] = useState<TwinFiltros>({ pessoas: true, empilhadeiras: true, veiculos: true });
  const [sel, setSel] = useState<{ id: string; x: number; y: number } | null>(null);
  const [h, setH] = useState(24);
  const cursor = FIM - (24 - h) * 3600 * 1000;
  const proximos = ULT24.filter((e) => Math.abs(Date.parse(e.timestamp) - cursor) < 45 * 60 * 1000);
  const cam = cameras.find((c) => c.id === sel?.id);
  const toggles: [keyof TwinFiltros, string][] = [["pessoas", "Pessoas"], ["empilhadeiras", "Empilhadeiras"], ["veiculos", "Veículos"]];

  return (
    <div className="flex flex-col gap-3">
      <PageTitle
        title="Gêmeo digital do CD"
        sub="Layout ilustrativo dos Galpões 6 e 7. Clique em uma câmera para abrir o feed."
        right={
          <>
            {toggles.map(([k, l]) => (
              <label key={k} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Switch checked={f[k]} onCheckedChange={(v) => setF((p) => ({ ...p, [k]: v }))} /> {l}
              </label>
            ))}
            <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Switch checked={heat} onCheckedChange={setHeat} /> Heatmap
            </label>
            <Button size="sm" variant="secondary" onClick={() => setIso((v) => !v)}>
              {iso ? "Ver em 2D" : "Ver em 2.5D"}
            </Button>
            <Button size="sm" onClick={() => engine.openReplay(60)}>
              <Moon className="h-3.5 w-3.5" /> A noite passada em 60 s
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)_300px] gap-3">
        <Panel bodyClassName="p-2">
          <DigitalTwin
            iso={iso}
            heatmap={heat}
            filtros={f}
            pings={h < 24 ? proximos.map((e) => e.camera) : []}
            onCamera={(id, r) => setSel({ id, x: Math.min(r.left + 20, window.innerWidth - 400), y: Math.min(r.top + 20, window.innerHeight - 300) })}
          />
          <div className="mt-2 flex flex-col gap-2 px-2 pb-1">
            <TwinLegenda />
            <div className="flex items-center gap-3">
              <span className="w-28 shrink-0 font-mono text-xs text-muted-foreground">
                {h >= 24 ? "Ao vivo" : `${fmtDateShort(cursor)} ${fmtTime(cursor, false)}`}
              </span>
              <Slider aria-label="Linha do tempo das últimas 24 horas" min={0} max={24} step={0.25} value={[h]} onValueChange={(v) => setH(v[0] ?? 24)} />
              <Button size="sm" variant="ghost" onClick={() => setH(24)}>Ao vivo</Button>
            </div>
          </div>
        </Panel>
        <Panel title={h >= 24 ? "Últimas 24 h" : "Eventos neste horário"} bodyClassName="p-2 overflow-y-auto max-h-[620px]">
          <ul className="flex flex-col gap-1.5">
            {(h >= 24 ? ULT24.slice(0, 14) : proximos).map((e) => (
              <li key={e.id}>
                <Link to="/ocorrencias" search={{ oc: e.id }} className="block rounded-md border bg-panel-2 px-2 py-1.5 hover:border-muted-foreground">
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <SevBadge sev={e.severidade} />
                    <span className="font-mono">{e.camera}</span>
                    <span className="ml-auto font-mono">{fmtTime(Date.parse(e.timestamp), false)}</span>
                  </div>
                  <div className="mt-0.5 text-xs">{tipoLabel(e.tipo)}</div>
                </Link>
              </li>
            ))}
            {h < 24 && proximos.length === 0 ? <li className="p-3 text-center text-xs text-dim">Sem eventos neste horário.</li> : null}
          </ul>
        </Panel>
      </div>
      {sel && cam ? (
        <div className="fixed z-30 w-[380px] rounded-lg border bg-panel p-1.5 shadow-2xl" style={{ left: sel.x, top: sel.y }}>
          <button type="button" aria-label="Fechar feed" onClick={() => setSel(null)} className="absolute -right-2 -top-2 z-30 rounded-full border bg-panel p-1 text-muted-foreground hover:text-foreground">
            <X className="h-3.5 w-3.5" />
          </button>
          <CameraFeed cam={cam} priority />
        </div>
      ) : null}
    </div>
  );
}

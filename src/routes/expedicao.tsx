import { createFileRoute } from "@tanstack/react-router";
import { cameras, expedicao, type Carga } from "@/data";
import { useConfig } from "@/config/formaggio";
import { pageHead } from "@/lib/head";
import { fmtNum, fmtTemp } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CameraFeed } from "@/components/CameraFeed";
import { Chip, PageTitle, Panel } from "@/components/kit";

export const Route = createFileRoute("/expedicao")({
  head: () => pageHead("Expedição", "Docas de expedição ao vivo com placa, rota, janela e a comparação Pedido × WMS × IA de cada carga."),
  component: Expedicao,
});

const CAM_DOCA: Record<string, string> = { D4: "CAM-07", D5: "CAM-08", D6: "CAM-08", D7: "CAM-09", D8: "CAM-09" };
const ATIVOS = new Set(["Carregando", "Conferência", "Aguardando doca"]);
const divergencia = (c: Carga): number => (c.volumes_contados_ia > 0 ? c.volumes_contados_ia - c.volumes_lidos_wms : 0);

function Barra({ label, valor, max, cor }: { label: string; valor: number; max: number; cor: string }) {
  return (
    <div className="grid grid-cols-[52px_minmax(0,1fr)_36px] items-center gap-2 text-[11px]">
      <span className="text-muted-foreground">{label}</span>
      <div className="h-2 overflow-hidden rounded-full bg-panel">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(valor / max) * 100}%`, backgroundColor: cor }} />
      </div>
      <span className="text-right font-mono tabular-nums">{fmtNum(valor)}</span>
    </div>
  );
}

function Expedicao() {
  const cfg = useConfig();
  const docas = cfg.docas.expedicao.map((d) => {
    const cargas = expedicao.filter((c) => c.doca === d);
    return { doca: d, carga: cargas.find((c) => ATIVOS.has(c.status)) ?? cargas[cargas.length - 1] };
  });
  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="Expedição" sub={`Docas ${cfg.docas.expedicao[0]}–${cfg.docas.expedicao[cfg.docas.expedicao.length - 1]} · contagem da IA comparada com pedido e WMS (integrações simuladas)`} />
      <div className="grid grid-cols-5 gap-2">
        {docas.map(({ doca, carga }) => {
          const cam = cameras.find((c) => c.id === CAM_DOCA[doca]);
          const div = carga ? divergencia(carga) : 0;
          const max = carga ? Math.max(carga.volumes_pedido, carga.volumes_contados_ia, 1) : 1;
          return (
            <div key={doca} className="flex flex-col gap-2 rounded-lg border bg-panel p-2" style={div !== 0 ? { borderColor: "var(--crit)" } : undefined}>
              <div className="flex items-center justify-between">
                <span className="font-mono text-lg font-bold">{doca}</span>
                {div !== 0 ? <Chip color="var(--crit)">{div > 0 ? `+${div}` : div}</Chip> : carga ? <Chip color="var(--ok)">ok</Chip> : null}
              </div>
              {cam ? <CameraFeed cam={cam} toolbar={false} /> : null}
              {carga ? (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded border-2 border-foreground/70 bg-foreground px-1.5 font-mono text-xs font-bold tracking-wider text-background">{carga.placa}</span>
                    <span className="truncate text-[10px] text-muted-foreground">LPR · {carga.carga}</span>
                  </div>
                  <div className="text-xs">
                    <div className="truncate font-medium">{carga.rota}</div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {carga.janela} · {carga.status} · baú {carga.temperatura_bau_c === null ? "seco" : fmtTemp(carga.temperatura_bau_c)}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 rounded-md bg-panel-2 p-2">
                    <Barra label="Pedido" valor={carga.volumes_pedido} max={max} cor="var(--muted-foreground)" />
                    <Barra label="WMS" valor={carga.volumes_lidos_wms} max={max} cor="var(--info)" />
                    <Barra label="IA" valor={carga.volumes_contados_ia} max={max} cor={div !== 0 ? "var(--crit)" : "var(--brand-yellow)"} />
                  </div>
                </>
              ) : (
                <p className="p-3 text-center text-xs text-dim">Sem carga programada.</p>
              )}
            </div>
          );
        })}
      </div>
      <Panel title="Cargas do dia" bodyClassName="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Carga</TableHead><TableHead>Doca</TableHead><TableHead>Placa</TableHead><TableHead>Rota</TableHead><TableHead>Janela</TableHead>
              <TableHead className="text-right">Pedidos</TableHead><TableHead className="text-right">Pedido</TableHead><TableHead className="text-right">WMS</TableHead>
              <TableHead className="text-right">IA</TableHead><TableHead>Divergência</TableHead><TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {expedicao.map((c) => {
              const div = divergencia(c);
              return (
                <TableRow key={c.carga}>
                  <TableCell className="font-mono text-xs font-semibold">{c.carga}</TableCell>
                  <TableCell className="font-mono text-xs">{c.doca}</TableCell>
                  <TableCell className="font-mono text-xs">{c.placa}</TableCell>
                  <TableCell className="text-xs">{c.rota}</TableCell>
                  <TableCell className="font-mono text-xs">{c.janela}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{c.pedidos}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{c.volumes_pedido}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{c.volumes_lidos_wms}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{c.volumes_contados_ia}</TableCell>
                  <TableCell>{div !== 0 ? <Chip color="var(--crit)">{div > 0 ? `+${div}` : div}</Chip> : <span className="text-xs text-dim">—</span>}</TableCell>
                  <TableCell className="text-xs">{c.status}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Panel>
    </div>
  );
}

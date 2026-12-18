import { useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { FileDown } from "lucide-react";
import { toast } from "sonner";
import { chatRespostas, eventos, kpis, tipoLabel } from "@/data";
import { KPI_ITEMS } from "@/data/kpiView";
import { getConfig } from "@/config/formaggio";
import { pageHead } from "@/lib/head";
import { fmtDateTime } from "@/lib/format";
import { THEME } from "@/lib/theme";
import { Button } from "@/components/ui/button";
import { LossChart, RoiPanel } from "@/components/widgets";
import { Kpi, PageTitle, Panel } from "@/components/kit";

export const Route = createFileRoute("/relatorios")({
  head: () => pageHead("Relatórios", "Relatório semanal pronto para exportar e simulador de retorno com os planos da proposta."),
  component: Relatorios,
});

const INI = Date.parse("2026-12-11T00:00:00-03:00");
const FIM = Date.parse("2026-12-18T00:00:00-03:00");
const RESUMO = chatRespostas.find((c) => c.pergunta.startsWith("Gere o relatório"))?.resposta ?? "";

function Relatorios() {
  const semana = useMemo(() => eventos.filter((e) => Date.parse(e.timestamp) >= INI && Date.parse(e.timestamp) < FIM), []);
  const porTipo = useMemo(() => {
    const m = new Map<string, number>();
    semana.forEach((e) => m.set(e.tipo, (m.get(e.tipo) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [semana]);

  const exportar = async (): Promise<void> => {
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const cfg = getConfig();
      doc.setFillColor(THEME.navy);
      doc.rect(0, 0, 210, 34, "F");
      doc.setTextColor("#ffffff");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text("Relatório semanal AntiF · 11 a 17/12/2026", 16, 16);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`${cfg.cliente.nome} · ${cfg.cliente.unidade}`, 16, 24);
      doc.setTextColor("#222222");
      let y = 46;
      doc.text(doc.splitTextToSize(RESUMO, 178) as string[], 16, y);
      y += 16;
      KPI_ITEMS.forEach((k) => {
        doc.text(`${k.label}: ${k.value} (${k.hint})`, 16, y);
        y += 6;
      });
      y += 4;
      doc.setFont("helvetica", "bold");
      doc.text("Ocorrências registradas na semana, por tipo", 16, y);
      doc.setFont("helvetica", "normal");
      y += 7;
      porTipo.forEach(([t, n]) => {
        doc.text(`${tipoLabel(t)}: ${n}`, 16, y);
        y += 6;
      });
      doc.setFontSize(8.5);
      doc.setTextColor("#666666");
      doc.text("Documento de demonstração. Valores simulados; dados reais após a implantação.", 16, 285);
      doc.save("relatorio-semanal-antif-11a17-12-2026.pdf");
      toast.success("Relatório semanal baixado neste computador.");
    } catch {
      toast.error("Não foi possível gerar o relatório. Tente de novo.");
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="Relatórios" sub="Relatório semanal e simulador de retorno com os planos da proposta comercial." />
      <Panel title="Relatório semanal · 11 a 17/12/2026" right={<Button size="sm" onClick={() => void exportar()}><FileDown className="h-3.5 w-3.5" /> Exportar PDF</Button>}>
        <p className="text-sm">{RESUMO}</p>
        <div className="mt-3 grid grid-cols-6 gap-2">
          {KPI_ITEMS.map((k) => (
            <Kpi key={k.label} label={k.label} value={k.value} hint={k.hint} {...(k.tone ? { tone: k.tone } : {})} />
          ))}
        </div>
        <div className="mt-3 grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3">
          <div className="rounded-lg border bg-panel-2 p-2">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Perda estimada × evitada · 30 dias</div>
            <LossChart height={170} />
          </div>
          <div className="rounded-lg border bg-panel-2 p-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Ocorrências registradas na semana ({semana.length})</div>
            <ul className="mt-2 flex flex-col gap-1">
              {porTipo.slice(0, 7).map(([t, n]) => (
                <li key={t} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-xs">
                  <span className="truncate">{tipoLabel(t)}</span>
                  <span className="font-mono">{n}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-2 text-[10px] text-dim">Atualizado em {fmtDateTime(Date.parse(kpis.atualizado_em))} · {kpis.nota}</p>
      </Panel>
      <Panel title="Simulador de ROI · planos da proposta">
        <RoiPanel />
      </Panel>
    </div>
  );
}

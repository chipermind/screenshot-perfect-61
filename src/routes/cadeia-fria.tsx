import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cameras, eventos, kpis, skus } from "@/data";
import { getConfig, turnoEm } from "@/config/formaggio";
import { useNow } from "@/sim/engine";
import { pageHead } from "@/lib/head";
import { fmtBRL, fmtDateTime, fmtTemp, hourOf } from "@/lib/format";
import { CameraFeed } from "@/components/CameraFeed";
import { ColdChart } from "@/components/widgets";
import { Chip, Kpi, PageTitle, Panel } from "@/components/kit";

export const Route = createFileRoute("/cadeia-fria")({
  head: () => pageHead("Cadeia fria", "Câmaras de resfriados e congelados: porta aberta ou fechada pela IA, temperatura e estoque em risco."),
  component: CadeiaFria,
});

const PORTAS = eventos.filter((e) => e.tipo === "PORTA_CAMARA_ABERTA");
const CASO = eventos[1];

function CadeiaFria() {
  const now = useNow(4000);
  const porTurno = useMemo(() => {
    const turnos = getConfig().turnos;
    return turnos.map((t) => {
      const n = PORTAS.filter((e) => {
        const ts = Date.parse(e.timestamp);
        return turnoEm(turnos, hourOf(ts) * 60 + new Date(ts).getMinutes())?.id === t.id;
      }).length;
      // estimativa da demo: 4,5 min de porta aberta por evento
      return { turno: t.nome.split(" (")[0], minutos: Math.round(n * 4.5) };
    });
  }, []);
  const camaras = [
    { nome: "Câmara fria · resfriados", faixa: "0 a 4 °C", cam: "CAM-12", zona: "FRIO", temp: 2.9 + Math.sin(now / 9000) * 0.2 },
    { nome: "Câmara de congelados", faixa: "−18 °C", cam: "CAM-14", zona: "CONG", temp: -18.1 + Math.sin(now / 7000) * 0.2 },
  ];
  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="Cadeia fria" sub="Laticínios, frios e congelados: a IA vê a porta; o sensor (integração simulada) mede a temperatura." right={<span className="text-lg font-semibold italic text-brand-yellow">“Perda não é só furto.”</span>} />
      <div className="grid grid-cols-2 gap-3">
        {camaras.map((c) => {
          const cam = cameras.find((x) => x.id === c.cam);
          const itens = skus.filter((s) => s.zona === c.zona);
          return (
            <Panel key={c.cam} title={`${c.nome} · ${c.faixa}`} right={<Chip color="var(--ok)">Porta fechada · visto pela IA</Chip>}>
              <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3">
                {cam ? <CameraFeed cam={cam} /> : null}
                <div className="flex flex-col gap-2">
                  <Kpi label="Temperatura agora" value={fmtTemp(c.temp)} tone="var(--info)" hint="sensor · integração simulada" />
                  <Kpi label="Itens monitorados" value={String(itens.length)} hint={itens.slice(0, 2).map((i) => i.descricao.split(" ").slice(0, 2).join(" ")).join(", ")} />
                </div>
              </div>
            </Panel>
          );
        })}
      </div>
      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3">
        <Panel title="OC-26998 · congelados, 18/12/2026 às 03:24" right={<Link to="/ocorrencias" search={{ oc: "OC-26998" }} className="hover:text-foreground">abrir ocorrência →</Link>}>
          {CASO?.telemetria ? <ColdChart telemetria={CASO.telemetria} height={250} /> : null}
          <div className="mt-2 grid grid-cols-4 gap-2">
            <Kpi label="Porta aberta" value="11 min" tone="var(--sev-alta)" />
            <Kpi label="Pico" value="−9,1 °C" tone="var(--crit)" />
            <Kpi label="Alerta ao supervisor" value="3 min" hint="WhatsApp · simulado" />
            <Kpi label="Estoque em risco" value={CASO?.estoque_em_risco?.valor ?? "—"} tone="var(--brand-yellow)" hint="lote preservado" />
          </div>
        </Panel>
        <div className="flex flex-col gap-3">
          <Panel title="Tempo de porta aberta por turno · 14 dias (min)">
            <ResponsiveContainer width="100%" height={150}>
              <BarChart data={porTurno} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                <CartesianGrid stroke="var(--border)" strokeOpacity={0.5} vertical={false} />
                <XAxis dataKey="turno" tick={{ fontSize: 10, fill: "var(--dim)" }} tickLine={false} axisLine={{ stroke: "var(--border)" }} />
                <YAxis tick={{ fontSize: 10, fill: "var(--dim)" }} tickLine={false} axisLine={false} />
                <Tooltip cursor={{ fill: "var(--accent)" }} contentStyle={{ backgroundColor: "var(--panel-2)", border: "1px solid var(--border)", fontSize: 11 }} formatter={(v: number) => [`${v} min`, "Porta aberta"]} />
                <Bar dataKey="minutos" fill="var(--info)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Panel>
          <Panel title="Registro para qualidade / APPCC" bodyClassName="p-2 max-h-[210px] overflow-y-auto">
            <ul className="flex flex-col gap-1">
              {PORTAS.slice(0, 10).map((e) => (
                <li key={e.id}>
                  <Link to="/ocorrencias" search={{ oc: e.id }} className="flex items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-accent">
                    <span className="font-mono text-muted-foreground">{fmtDateTime(Date.parse(e.timestamp)).slice(0, 16)}</span>
                    <span className="font-mono">{e.camera}</span>
                    <span className="truncate">{e.id}</span>
                    <span className="ml-auto text-dim">{e.colaborador}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
      <p className="text-[10px] text-dim">{kpis.cadeia_fria_ok} · estoque de congelados de alto valor: {fmtBRL(86400, 0)} (simulado)</p>
    </div>
  );
}

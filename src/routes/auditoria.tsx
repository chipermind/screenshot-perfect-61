import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { eventos, skus, tipoLabel, type Sku } from "@/data";
import { pageHead } from "@/lib/head";
import { fmtBRL, fmtDateTime, fmtNum } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Chip, PageTitle, Panel } from "@/components/kit";

export const Route = createFileRoute("/auditoria")({
  head: () => pageHead("Auditoria", "Divergências por item e categoria, itens de alto valor e conciliação entre inventário sistêmico e contagem visual."),
  component: Auditoria,
});

const TIPOS_DIV = new Set(["VOLUME_SEM_LEITURA", "DIVERGENCIA_CONTAGEM", "RETIRADA_AREA_RESTRITA", "VOLUME_SAIDA_PEDESTRE"]);
const INCOMPATIVEIS = new Set(["MOVIMENTO_FORA_ROTA", "ACESSO_FORA_TURNO", "RETIRADA_AREA_RESTRITA", "VOLUME_SAIDA_PEDESTRE"]);

interface LinhaSku {
  sku: Sku;
  n: number;
  qtd: number;
  valor: number;
  sistemico: number;
  visual: number;
}

function Auditoria() {
  const linhas = useMemo<LinhaSku[]>(() => {
    return skus
      .map((sku, i) => {
        const evs = eventos.filter((e) => e.sku_relacionado === sku.sku && TIPOS_DIV.has(e.tipo) && e.status !== "descartado");
        const qtd = evs.reduce((a, e) => a + (e.quantidade_estimada ?? 0), 0);
        // estoque sistêmico simulado, determinístico por item
        const sistemico = 80 + ((i * 37) % 140);
        return { sku, n: evs.length, qtd, valor: evs.reduce((a, e) => a + e.valor_estimado, 0), sistemico, visual: sistemico - qtd };
      })
      .sort((a, b) => b.valor - a.valor);
  }, []);
  const porCategoria = useMemo(() => {
    const m = new Map<string, number>();
    linhas.forEach((l) => m.set(l.sku.categoria, (m.get(l.sku.categoria) ?? 0) + l.valor));
    return [...m.entries()].map(([categoria, valor]) => ({ categoria, valor: Math.round(valor) })).sort((a, b) => b.valor - a.valor);
  }, [linhas]);
  const altoValor = linhas.filter((l) => l.sku.alto_valor);
  const movs = eventos.filter((e) => INCOMPATIVEIS.has(e.tipo)).slice(0, 9);

  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="Auditoria de estoque e movimentações" sub="Divergências dos últimos 14 dias, sem contar ocorrências descartadas. Valores simulados." />
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-3">
        <Panel title="Divergências por item" bodyClassName="p-0 max-h-[360px] overflow-y-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead><TableHead>Item</TableHead><TableHead>Categoria</TableHead>
                <TableHead className="text-right">Ocorrências</TableHead><TableHead className="text-right">Volumes</TableHead><TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {linhas.map((l) => (
                <TableRow key={l.sku.sku}>
                  <TableCell className="font-mono text-xs">{l.sku.sku}</TableCell>
                  <TableCell className="text-xs">{l.sku.descricao} {l.sku.alto_valor ? <Chip color="var(--brand-yellow)" className="ml-1">alto valor</Chip> : null}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{l.sku.categoria}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{l.n}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{l.qtd}</TableCell>
                  <TableCell className="text-right font-mono text-xs">{fmtBRL(l.valor)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
        <Panel title="Valor divergente por categoria (R$)">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={porCategoria} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 40 }}>
              <CartesianGrid stroke="var(--border)" strokeOpacity={0.5} horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 10, fill: "var(--dim)" }} tickLine={false} axisLine={false} />
              <YAxis type="category" dataKey="categoria" width={110} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ fill: "var(--accent)" }} contentStyle={{ backgroundColor: "var(--panel-2)", border: "1px solid var(--border)", fontSize: 11 }} formatter={(v: number) => [fmtBRL(v, 0), "Divergência"]} />
              <Bar dataKey="valor" fill="var(--brand-red)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Panel title="Ranking · itens de alto valor">
          <ol className="flex flex-col gap-1.5">
            {altoValor.slice(0, 9).map((l, i) => (
              <li key={l.sku.sku} className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-2 text-xs">
                <span className="font-mono text-dim">{i + 1}</span>
                <span className="truncate">{l.sku.descricao}</span>
                <span className="font-mono text-muted-foreground">{fmtBRL(l.sku.valor_unit)} · {l.qtd} vol.</span>
              </li>
            ))}
          </ol>
        </Panel>
        <Panel title="Inventário sistêmico × contagem visual">
          <ul className="flex flex-col gap-1.5">
            {linhas.filter((l) => l.qtd > 0).slice(0, 8).map((l) => (
              <li key={l.sku.sku} className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-2 text-xs">
                <span className="truncate">{l.sku.descricao}</span>
                <span className="font-mono text-muted-foreground">{fmtNum(l.sistemico)}</span>
                <span className="font-mono">{fmtNum(l.visual)}</span>
                <Chip color="var(--crit)">−{l.qtd}</Chip>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[10px] text-dim">Colunas: sistêmico (ERP, simulado) · visual (IA) · diferença.</p>
        </Panel>
        <Panel title="Movimentações incompatíveis com o processo">
          <ul className="flex flex-col gap-1">
            {movs.map((e) => (
              <li key={e.id}>
                <Link to="/ocorrencias" search={{ oc: e.id }} className="block rounded px-1.5 py-1 text-xs hover:bg-accent">
                  <span className="font-mono text-[10px] text-muted-foreground">{fmtDateTime(Date.parse(e.timestamp)).slice(0, 16)} · {e.camera}</span>
                  <div className="truncate">{tipoLabel(e.tipo)} · {e.colaborador ?? "sem crachá"}</div>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

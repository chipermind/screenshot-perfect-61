import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { ArrowLeft, Check, FileDown, MessageSquare, UserPlus, X, ZoomIn } from "lucide-react";
import { toast } from "sonner";
import { cameras, eventos, kpis, skuDe, STATUS_LABEL, tipoLabel, TIPO_LABEL, zonaNome, zonas, type Evento, type Severidade, type StatusOc } from "@/data";
import { KPI_ITEMS } from "@/data/kpiView";
import { useConfig } from "@/config/formaggio";
import { engine, useEngine, useOcorrencias } from "@/sim/engine";
import { exportarDossie } from "@/lib/dossie";
import { pageHead } from "@/lib/head";
import { fmtBRL, fmtDateTime, fmtPct } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { CameraFeed } from "@/components/CameraFeed";
import { FrameThumb } from "@/components/FrameThumb";
import { ColdChart, ErpCross } from "@/components/widgets";
import { Kpi, PageTitle, Panel, SevBadge, SIM, StatusBadge } from "@/components/kit";

export const Route = createFileRoute("/ocorrencias")({
  validateSearch: z.object({
    oc: z.string().optional(),
    status: z.string().optional(),
    sev: z.string().optional(),
    zona: z.string().optional(),
    tipo: z.string().optional(),
    pagina: z.number().optional(),
  }),
  head: () => pageHead("Ocorrências", "Ocorrências com evidências, linha do tempo entre câmeras, cruzamento ERP/WMS e dossiê para auditoria."),
  component: Ocorrencias,
});

const TODOS = "todos";
const POR_PAGINA = 14;
const SEVS: Severidade[] = ["crítica", "alta", "média", "baixa"];
const AVISO = "A IA apoia a decisão. Toda ocorrência exige validação humana.";

function Ocorrencias() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const ocs = useOcorrencias();
  const set = (patch: Partial<typeof s>): void => void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  const sel = ocs.find((o) => o.id === s.oc);
  const lista = useMemo(
    () =>
      ocs
        .filter((o) => (!s.status || o.status === s.status) && (!s.sev || o.severidade === s.sev) && (!s.zona || o.zona === s.zona) && (!s.tipo || o.tipo === s.tipo))
        .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)),
    [ocs, s.status, s.sev, s.zona, s.tipo],
  );
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, s.pagina ?? 1));

  if (sel) return <Detalhe oc={sel} onBack={() => set({ oc: undefined })} />;
  return (
    <div className="flex flex-col gap-3">
      <PageTitle
        title="Ocorrências"
        sub={`${lista.length} ocorrências em 14 dias · fluxo Novo → Em análise → Confirmado ou Descartado`}
        right={
          <>
            <Filtro label="Status" value={s.status} onChange={(v) => set({ status: v, pagina: undefined })} options={Object.entries(STATUS_LABEL)} />
            <Filtro label="Severidade" value={s.sev} onChange={(v) => set({ sev: v, pagina: undefined })} options={SEVS.map((x) => [x, x])} />
            <Filtro label="Zona" value={s.zona} onChange={(v) => set({ zona: v, pagina: undefined })} options={zonas.map((z) => [z.id, z.nome])} />
            <Filtro label="Tipo" value={s.tipo} onChange={(v) => set({ tipo: v, pagina: undefined })} options={Object.entries(TIPO_LABEL).slice(0, 10)} />
          </>
        }
      />
      <div className="grid grid-cols-6 gap-2">
        {KPI_ITEMS.map((k) => (
          <Kpi key={k.label} label={k.label} value={k.value} hint={k.hint} {...(k.tone ? { tone: k.tone } : {})} />
        ))}
      </div>
      <p className="rounded-md border border-info/40 bg-info/10 px-3 py-1.5 text-xs text-info">{AVISO}</p>
      <div className="rounded-lg border bg-panel">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead><TableHead>Data e hora</TableHead><TableHead>Ocorrência</TableHead><TableHead>Câmera</TableHead>
              <TableHead>Severidade</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Valor estimado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((o) => (
              <TableRow key={o.id} className="cursor-pointer" onClick={() => set({ oc: o.id })}>
                <TableCell className="font-mono text-xs font-semibold">
                  <Link to="/ocorrencias" search={{ oc: o.id }}>{o.id}</Link>
                </TableCell>
                <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">{fmtDateTime(Date.parse(o.timestamp))}</TableCell>
                <TableCell className="max-w-[420px] truncate text-xs">{o.titulo}</TableCell>
                <TableCell className="font-mono text-xs">{o.camera}</TableCell>
                <TableCell><SevBadge sev={o.severidade} /></TableCell>
                <TableCell><StatusBadge status={o.status} /></TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">{o.valor_estimado > 0 ? fmtBRL(o.valor_estimado) : "—"}</TableCell>
              </TableRow>
            ))}
            {lista.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">Nenhuma ocorrência com esses filtros.</TableCell></TableRow>
            ) : null}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between border-t px-3 py-2 text-xs text-muted-foreground">
          <span>Página {pagina} de {paginas}</span>
          <div className="flex gap-1">
            <Button size="sm" variant="secondary" disabled={pagina <= 1} onClick={() => set({ pagina: pagina - 1 })}>Anterior</Button>
            <Button size="sm" variant="secondary" disabled={pagina >= paginas} onClick={() => set({ pagina: pagina + 1 })}>Próxima</Button>
          </div>
        </div>
      </div>
      <p className="text-[10px] text-dim">{kpis.nota}</p>
    </div>
  );
}

function Filtro({ label, value, onChange, options }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void; options: string[][] }) {
  return (
    <Select value={value ?? TODOS} onValueChange={(v) => onChange(v === TODOS ? undefined : v)}>
      <SelectTrigger aria-label={label} className="h-8 w-40 text-xs"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={TODOS}>{label}: todos</SelectItem>
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v ?? ""}>{l}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function multiCamera(oc: Evento): { cam: string; hora: string; txt: string }[] {
  if (oc.id === "OC-26999") {
    return [
      { cam: "CAM-08", hora: "21:47:12", txt: "3 caixas cruzam a linha virtual da D5 sem leitura" },
      { cam: "CAM-17", hora: "21:49:30", txt: "Conferência de saída fecha a carga com 12 volumes" },
      { cam: "CAM-01", hora: "22:03:00", txt: "LPR registra a saída da placa PCX-4F21" },
    ];
  }
  if (oc.id === "OC-26998") {
    return [
      { cam: "CAM-14", hora: "03:24:40", txt: "Porta aberta com palete parado na soleira" },
      { cam: "CAM-12", hora: "03:27:40", txt: "Corredor das câmaras sem movimentação" },
      { cam: "CAM-14", hora: "03:35:52", txt: "Porta fechada pelo supervisor" },
    ];
  }
  const outra = cameras.find((c) => c.zona === oc.zona && c.id !== oc.camera)?.id ?? "CAM-17";
  const hora = fmtDateTime(Date.parse(oc.timestamp)).slice(11);
  return [
    { cam: oc.camera, hora, txt: tipoLabel(oc.tipo) },
    { cam: outra, hora: fmtDateTime(Date.parse(oc.timestamp) + 95000).slice(11), txt: "Continuidade do trajeto na zona vizinha" },
  ];
}

function Detalhe({ oc, onBack }: { oc: Evento; onBack: () => void }) {
  const cfg = useConfig();
  const trilha = useEngine((s) => s.audit[oc.id]);
  const comentarios = useEngine((s) => s.comments[oc.id]);
  const [acao, setAcao] = useState<StatusOc | null>(null);
  const [motivo, setMotivo] = useState("");
  const [comentario, setComentario] = useState("");
  const [zoom, setZoom] = useState<number | null>(null);
  const [gerando, setGerando] = useState(false);
  const cam = cameras.find((c) => c.id === oc.camera) ?? cameras[0];
  const sku = skuDe(oc.sku_relacionado);
  const quem = cfg.usuario.perfil;
  const fechada = oc.status === "confirmado" || oc.status === "descartado";
  const auditoria = [
    { quando: Date.parse(oc.timestamp), quem: "AntiF Core", acao: "Ocorrência criada automaticamente a partir da regra de vídeo" },
    ...(oc.validado_por && eventos.some((e) => e.id === oc.id) ? [{ quando: Date.parse(oc.timestamp) + 9 * 3600000, quem: oc.validado_por, acao: `Registro anterior: ${STATUS_LABEL[eventos.find((e) => e.id === oc.id)?.status ?? oc.status]}` }] : []),
    ...(trilha ?? []),
  ];
  if (!cam) return null;

  const confirmar = (): void => {
    if (!acao || motivo.trim().length < 3) {
      toast.error("Informe o motivo da decisão.");
      return;
    }
    engine.setStatus(oc, acao, motivo.trim(), quem);
    toast.success(acao === "confirmado" ? `${oc.id} validada` : `${oc.id} descartada como falso positivo`, {
      description: acao === "confirmado" ? `Valor somado aos R$ protegidos hoje ${SIM}` : `Exemplo enviado para retreinar o modelo ${SIM}`,
    });
    setAcao(null);
    setMotivo("");
  };
  const dossie = async (): Promise<void> => {
    setGerando(true);
    try {
      await exportarDossie(oc, trilha ?? []);
      engine.addAudit(oc.id, quem, "Exportou o dossiê em PDF");
      toast.success("Dossiê gerado", { description: `dossie-${oc.id}.pdf baixado neste computador.` });
    } catch {
      toast.error("Não foi possível gerar o dossiê. Tente de novo.");
    } finally {
      setGerando(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <PageTitle
        title={`${oc.id} · ${oc.titulo}`}
        sub={`${fmtDateTime(Date.parse(oc.timestamp))} · ${oc.camera} · ${zonaNome(oc.zona)} · ${tipoLabel(oc.tipo)}`}
        right={
          <>
            <SevBadge sev={oc.severidade} />
            <StatusBadge status={oc.status} />
            <Button size="sm" variant="secondary" onClick={onBack}><ArrowLeft className="h-3.5 w-3.5" /> Voltar</Button>
          </>
        }
      />
      <p className="rounded-md border border-info/40 bg-info/10 px-3 py-1.5 text-xs text-info">{AVISO}</p>
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-3">
        <div className="flex min-w-0 flex-col gap-3">
          <Panel title={`Clipe de evidência · ${oc.evidencias.clip_s} s`} bodyClassName="p-2">
            <CameraFeed cam={cam} priority />
            <div className="mt-2 grid grid-cols-6 gap-1.5">
              {Array.from({ length: Math.min(6, oc.evidencias.keyframes) }, (_, i) => (
                <button key={i} type="button" aria-label={`Ampliar keyframe ${i + 1}`} onClick={() => setZoom(i)} className="group relative">
                  <FrameThumb videoKey={cam.video} t={1.5 + i * 2.4} mono />
                  <ZoomIn className="absolute right-1 top-1 h-3 w-3 text-foreground opacity-0 group-hover:opacity-100" />
                </button>
              ))}
            </div>
          </Panel>
          <Panel title="Linha do tempo entre câmeras">
            <div className="grid grid-cols-3 gap-2">
              {multiCamera(oc).map((m, i) => {
                const c = cameras.find((x) => x.id === m.cam);
                return (
                  <div key={`${m.cam}${i}`}>
                    <FrameThumb videoKey={c?.video ?? cam.video} t={3 + i * 4} mono />
                    <div className="mt-1 font-mono text-[11px]"><b className="text-brand-yellow">{m.hora}</b> · {m.cam}</div>
                    <div className="text-[11px] text-muted-foreground">{m.txt}</div>
                  </div>
                );
              })}
            </div>
            {oc.roteiro ? (
              <ol className="mt-3 flex flex-col gap-1 border-l pl-3">
                {oc.roteiro.map((r) => (
                  <li key={r.t} className="text-xs"><span className="font-mono text-muted-foreground">{r.t}</span> · {r.evento}</li>
                ))}
              </ol>
            ) : null}
          </Panel>
          {oc.cruzamento_erp ? (
            <Panel title="Cruzamento ERP/WMS" right={<span>integração simulada</span>}><ErpCross c={oc.cruzamento_erp} className="border-0 p-0" /></Panel>
          ) : null}
          {oc.telemetria ? (
            <Panel title="Temperatura da câmara" right={oc.estoque_em_risco ? <span>{oc.estoque_em_risco.valor} em estoque preservado</span> : null}>
              <ColdChart telemetria={oc.telemetria} />
            </Panel>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <Panel title="Resumo">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
              <dt className="text-muted-foreground">Confiança</dt><dd className="font-mono">{fmtPct(oc.confianca, 0)}</dd>
              <dt className="text-muted-foreground">Objetos</dt><dd>{oc.objetos.join(", ")}</dd>
              <dt className="text-muted-foreground">Item</dt><dd className="truncate">{sku ? `${sku.descricao} (SKU ${sku.sku})` : "—"}</dd>
              <dt className="text-muted-foreground">Quantidade</dt><dd className="font-mono">{oc.quantidade_estimada ?? "—"}</dd>
              <dt className="text-muted-foreground">Valor estimado</dt><dd className="font-mono">{oc.valor_estimado > 0 ? fmtBRL(oc.valor_estimado) : "—"}</dd>
              <dt className="text-muted-foreground">Identificação</dt><dd>{oc.colaborador ?? "—"} <span className="text-dim">(crachá e área; sem reconhecimento facial)</span></dd>
            </dl>
            {oc.mensagem_comercial ? <p className="mt-2 border-t pt-2 text-xs italic text-muted-foreground">{oc.mensagem_comercial}</p> : null}
          </Panel>
          <Panel title="Ações">
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" disabled={fechada && oc.status === "confirmado"} onClick={() => setAcao("confirmado")}><Check className="h-3.5 w-3.5" /> Validar ocorrência</Button>
              <Button size="sm" variant="secondary" disabled={fechada && oc.status === "descartado"} onClick={() => setAcao("descartado")}><X className="h-3.5 w-3.5" /> Falso positivo</Button>
              {oc.status === "novo" ? (
                <Button size="sm" variant="secondary" onClick={() => { engine.setStatus(oc, "em_analise", "", quem); toast.success(`${oc.id} em análise`); }}>Abrir análise</Button>
              ) : null}
              <Button size="sm" variant="secondary" onClick={() => { engine.addAudit(oc.id, quem, "Atribuiu à Coordenação de Segurança"); toast.success(`Atribuída à Coordenação de Segurança ${SIM}`); }}>
                <UserPlus className="h-3.5 w-3.5" /> Atribuir
              </Button>
              <Button size="sm" variant="outline" className="col-span-2" disabled={gerando} onClick={() => void dossie()}>
                <FileDown className="h-3.5 w-3.5" /> {gerando ? "Gerando dossiê…" : "Exportar dossiê PDF"}
              </Button>
            </div>
            <form
              className="mt-3 flex flex-col gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (comentario.trim().length === 0) return;
                engine.addComment(oc.id, comentario.trim().slice(0, 500), quem);
                setComentario("");
              }}
            >
              <Textarea aria-label="Comentário" value={comentario} maxLength={500} onChange={(e) => setComentario(e.target.value)} placeholder="Comentar…" className="min-h-14 text-xs" />
              <Button type="submit" size="sm" variant="secondary"><MessageSquare className="h-3.5 w-3.5" /> Comentar</Button>
            </form>
            {comentarios?.map((c) => (
              <div key={c.quando} className="mt-2 rounded-md border bg-panel-2 p-2 text-xs">
                <div className="font-mono text-[10px] text-dim">{fmtDateTime(c.quando)} · {quem}</div>
                {c.texto}
              </div>
            ))}
          </Panel>
          <Panel title="Trilha de auditoria imutável" right={<span>somente acréscimo</span>}>
            <ol className="flex flex-col gap-1.5">
              {auditoria.map((a, i) => (
                <li key={`${a.quando}-${i}`} className={cn("border-l-2 pl-2 text-xs", i === 0 ? "border-brand-yellow" : "border-border")}>
                  <div className="font-mono text-[10px] text-dim">{fmtDateTime(a.quando)} · {a.quem}</div>
                  {a.acao}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-[10px] text-dim">Registro local desta sessão de demonstração.</p>
          </Panel>
        </div>
      </div>

      <Dialog open={acao !== null} onOpenChange={(o) => !o && setAcao(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{acao === "confirmado" ? "Validar ocorrência" : "Descartar como falso positivo"}</DialogTitle>
            <DialogDescription>
              {acao === "confirmado" ? "Sua validação confirma a ocorrência e registra a decisão na trilha de auditoria." : "O descarte alimenta o retreino do modelo e fica registrado na trilha de auditoria."}
            </DialogDescription>
          </DialogHeader>
          <Textarea aria-label="Motivo da decisão" value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo da decisão (obrigatório)" />
          <DialogFooter>
            <Button variant="secondary" onClick={() => setAcao(null)}>Cancelar</Button>
            <Button onClick={confirmar}>Confirmar decisão</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={zoom !== null} onOpenChange={(o) => !o && setZoom(null)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Keyframe {(zoom ?? 0) + 1} · {oc.camera}</DialogTitle>
            <DialogDescription>Quadro de evidência ampliado.</DialogDescription>
          </DialogHeader>
          {zoom !== null ? <FrameThumb videoKey={cam.video} t={1.5 + zoom * 2.4} mono box={{ x: 0.34, y: 0.26, w: 0.3, h: 0.52 }} /> : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

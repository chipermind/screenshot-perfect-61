import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { ArrowLeft, Search } from "lucide-react";
import { toast } from "sonner";
import { cameras, eventos, tipoLabel, zonaNome, zonas, type Camera } from "@/data";
import { useConfig } from "@/config/formaggio";
import { DEMO_START, useEngine } from "@/sim/engine";
import { pageHead } from "@/lib/head";
import { fmtTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CameraFeed } from "@/components/CameraFeed";
import { FrameThumb } from "@/components/FrameThumb";
import { Chip, PageTitle, Panel, SEV_VAR, SIM } from "@/components/kit";

export const Route = createFileRoute("/cameras")({
  validateSearch: z.object({
    cam: z.string().optional(),
    zona: z.string().optional(),
    status: z.string().optional(),
    analitico: z.string().optional(),
  }),
  head: () => pageHead("Câmeras", "As 20 câmeras do CD com camadas de IA, linha do tempo de 24 horas e busca inteligente."),
  component: Cameras,
});

const ANALITICOS = [...new Set(cameras.flatMap((c) => c.analiticos))].sort();
const TODAS = "todas";
const DIA = 24 * 3600 * 1000;

function Cameras() {
  const s = Route.useSearch();
  const navigate = Route.useNavigate();
  const extra = useEngine((st) => st.extraCams);
  const todas = useMemo(() => [...cameras, ...extra], [extra]);
  const sel = todas.find((c) => c.id === s.cam);
  const set = (patch: Partial<typeof s>): void => void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }) });
  const lista = todas.filter(
    (c) => (!s.zona || c.zona === s.zona) && (!s.status || c.status === s.status) && (!s.analitico || c.analiticos.includes(s.analitico)),
  );

  if (sel) return <Player cam={sel} onBack={() => set({ cam: undefined })} />;
  return (
    <div className="flex flex-col gap-3">
      <PageTitle
        title="Câmeras"
        sub={`${lista.length} de ${todas.length} câmeras · até 9 vídeos ativos por vez; os demais pausam fora da tela`}
        right={
          <>
            <Filtro label="Zona" value={s.zona} onChange={(v) => set({ zona: v })} options={zonas.map((z) => [z.id, z.nome])} />
            <Filtro label="Status" value={s.status} onChange={(v) => set({ status: v })} options={[["online", "Online"], ["degradada", "Degradada"]]} />
            <Filtro label="Analítico" value={s.analitico} onChange={(v) => set({ analitico: v })} options={ANALITICOS.map((a) => [a, a])} />
          </>
        }
      />
      <div className="grid grid-cols-4 gap-2">
        {lista.map((c) => (
          <div key={c.id}>
            <CameraFeed cam={c} onOpen={() => set({ cam: c.id })} />
            <div className="mt-1 flex flex-wrap gap-1">
              {c.analiticos.map((a) => (
                <Chip key={a} color="var(--muted-foreground)" className="normal-case">{a}</Chip>
              ))}
            </div>
          </div>
        ))}
        {lista.length === 0 ? <p className="col-span-4 rounded-lg border bg-panel p-8 text-center text-sm text-muted-foreground">Nenhuma câmera com esses filtros.</p> : null}
      </div>
    </div>
  );
}

function Filtro({ label, value, onChange, options }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void; options: string[][] }) {
  return (
    <Select value={value ?? TODAS} onValueChange={(v) => onChange(v === TODAS ? undefined : v)}>
      <SelectTrigger aria-label={label} className="h-8 w-44 text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TODAS}>{label}: todas</SelectItem>
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v ?? ""}>{l}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const ETAPAS = ["Indexando 18 h de vídeo…", "Filtrando por classe…", "Ranqueando…"] as const;

function Player({ cam, onBack }: { cam: Camera; onBack: () => void }) {
  const cfg = useConfig();
  const [vel, setVel] = useState(1);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [q, setQ] = useState("pessoa com caixa saindo pela D5 depois das 21h");
  const [etapa, setEtapa] = useState(-1);
  const [marcado, setMarcado] = useState<string | null>(null);
  const marcas = useMemo(() => eventos.filter((e) => e.camera === cam.id && DEMO_START - Date.parse(e.timestamp) < DIA && DEMO_START >= Date.parse(e.timestamp)), [cam.id]);

  useEffect(() => {
    if (video) video.playbackRate = vel;
  }, [video, vel]);
  useEffect(() => {
    if (etapa < 0 || etapa >= ETAPAS.length) return;
    const id = setTimeout(() => setEtapa((e) => e + 1), 800);
    return () => clearTimeout(id);
  }, [etapa]);

  const resultados = useMemo(() => {
    const termos = q.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    const doca = /d[4-8]/.exec(q.toLowerCase())?.[0];
    return eventos
      .map((e) => {
        const texto = `${e.titulo} ${e.objetos.join(" ")} ${tipoLabel(e.tipo)} ${zonaNome(e.zona)}`.toLowerCase();
        const hits = termos.filter((w) => texto.includes(w)).length;
        const bonus = doca && texto.includes(doca) ? 2 : 0;
        return { e, score: Math.min(0.97, 0.52 + (hits + bonus) * 0.09 + e.confianca * 0.08) , hits: hits + bonus };
      })
      .filter((r) => r.hits > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }, [q]);

  return (
    <div className="flex flex-col gap-3">
      <PageTitle
        title={`${cam.id} · ${cfg.nomesCameras[cam.id] ?? cam.nome}`}
        sub={zonaNome(cam.zona)}
        right={<Button size="sm" variant="secondary" onClick={onBack}><ArrowLeft className="h-3.5 w-3.5" /> Todas as câmeras</Button>}
      />
      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          <CameraFeed cam={cam} priority onVideo={setVideo} />
          <div className="rounded-lg border bg-panel p-3">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Linha do tempo · 24 h</span>
              <div className="ml-auto flex items-center gap-1">
                {[1, 2, 4].map((v) => (
                  <button key={v} type="button" onClick={() => setVel(v)} className={cn("rounded px-2 py-0.5 font-mono text-xs", v === vel ? "bg-brand-yellow text-primary-foreground" : "border hover:bg-accent")}>
                    {v}×
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setVel(1);
                    setMarcado(null);
                    toast.success(`${cam.id}: de volta ao vivo`);
                  }}
                  className="ml-1 rounded border border-crit/50 bg-crit/10 px-2 py-0.5 font-mono text-xs text-crit"
                >
                  ● Ao vivo
                </button>
              </div>
            </div>
            <div className="relative mt-3 h-7 rounded bg-panel-2">
              {Array.from({ length: 25 }, (_, i) => (
                <span key={i} className="absolute top-0 h-full border-l border-border/60" style={{ left: `${(i / 24) * 100}%` }} />
              ))}
              {marcas.map((e) => {
                const p = 1 - (DEMO_START - Date.parse(e.timestamp)) / DIA;
                return (
                  <button
                    key={e.id}
                    type="button"
                    title={`${fmtTime(Date.parse(e.timestamp), false)} · ${e.titulo}`}
                    aria-label={`Evento ${e.id}`}
                    onClick={() => {
                      setMarcado(e.id);
                      toast(`Reproduzindo evidência de ${e.id}`, { description: `${fmtTime(Date.parse(e.timestamp))} · ${e.titulo} ${SIM}` });
                    }}
                    className={cn("absolute top-0 h-full w-1.5 -translate-x-1/2 rounded-sm", marcado === e.id && "ring-2 ring-foreground")}
                    style={{ left: `${p * 100}%`, backgroundColor: SEV_VAR[e.severidade] }}
                  />
                );
              })}
              <span className="absolute right-0 top-0 h-full w-0.5 bg-crit" />
            </div>
            <div className="mt-1 flex justify-between font-mono text-[10px] text-dim">
              <span>17/12 08:20</span><span>14:20</span><span>20:20</span><span>02:20</span><span>agora</span>
            </div>
            <p className="mt-1 text-[11px] text-dim">{marcas.length} eventos nesta câmera nas últimas 24 h. Clique em um marcador para rever a evidência.</p>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <Panel title="Painel técnico">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
              {(
                [
                  ["Modelo", cam.modelo], ["Resolução", cam.resolucao.replace("x", "×")], ["Quadros", `${cam.fps} fps`], ["Latência", `${cam.latencia_ms} ms`],
                  ["IP", cam.ip], ["Gravador", cam.nvr], ["Retenção", `${cam.gravacao_dias} dias`], ["Privacidade", cam.privacidade_rostos],
                  ["Analíticos", cam.analiticos.join(" · ")],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="truncate font-mono">{v}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Busca inteligente">
            <form
              className="flex gap-1.5"
              onSubmit={(ev) => {
                ev.preventDefault();
                setEtapa(0);
              }}
            >
              <Input aria-label="Busca em linguagem natural" value={q} onChange={(ev) => setQ(ev.target.value)} className="h-8 text-xs" />
              <Button type="submit" size="sm" aria-label="Buscar"><Search className="h-3.5 w-3.5" /></Button>
            </form>
            <div className="mt-2 flex flex-col gap-1 font-mono text-[11px]">
              {ETAPAS.map((t, i) => (etapa >= i ? <div key={t} className={etapa > i ? "text-ok" : "text-brand-yellow"}>{etapa > i ? "✓" : "…"} {t}</div> : null))}
            </div>
            {etapa >= ETAPAS.length ? (
              <ul className="mt-2 flex flex-col gap-1.5">
                {resultados.map(({ e, score }) => (
                  <li key={e.id}>
                    <Link to="/ocorrencias" search={{ oc: e.id }} className="grid grid-cols-[64px_minmax(0,1fr)] gap-2 rounded-md border bg-panel-2 p-1.5 hover:border-muted-foreground">
                      <FrameThumb videoKey={cameras.find((c) => c.id === e.camera)?.video ?? cam.video} t={5} mono />
                      <div className="min-w-0 text-[11px]">
                        <div className="flex justify-between font-mono text-muted-foreground">
                          <span>{e.camera} · {fmtTime(Date.parse(e.timestamp), false)}</span>
                          <span className="text-brand-yellow">{score.toFixed(2).replace(".", ",")}</span>
                        </div>
                        <div className="line-clamp-2">{e.titulo}</div>
                      </div>
                    </Link>
                  </li>
                ))}
                {resultados.length === 0 ? <li className="text-xs text-dim">Nenhum recorte encontrado para essa busca.</li> : null}
                <li className="text-[10px] text-dim">Busca sobre os eventos simulados da demonstração.</li>
              </ul>
            ) : null}
          </Panel>
        </div>
      </div>
    </div>
  );
}

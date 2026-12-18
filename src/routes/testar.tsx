import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Hexagon, Minus, Plus, RotateCcw, Upload, Video } from "lucide-react";
import { toast } from "sonner";
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Camera, Evento } from "@/data";
import type { Box, DetClass } from "@/data/tracks";
import { useConfig } from "@/config/formaggio";
import { engine } from "@/sim/engine";
import { cruzamento, dentroDoPoligono, type Pt } from "@/lib/geometry";
import { pageHead } from "@/lib/head";
import { fmtTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CameraFeed } from "@/components/CameraFeed";
import { Kpi, PageTitle, Panel } from "@/components/kit";

export const Route = createFileRoute("/testar")({
  head: () => pageHead("Testar com sua câmera", "Solte um vídeo da doca ou use a webcam: a IA roda neste navegador, com linha virtual e contagem ao vivo."),
  component: Testar,
});

const MAX_MB = 300;
const PERMANENCIA_S = 5;
type Ferramenta = "linha" | "zona" | null;

function Testar() {
  const cfg = useConfig();
  const [src, setSrc] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [tool, setTool] = useState<Ferramenta>(null);
  const [linha, setLinha] = useState<Pt[]>([]);
  const [zona, setZona] = useState<Pt[]>([]);
  const [zonaFechada, setZonaFechada] = useState(false);
  const [cont, setCont] = useState({ entrada: 0, saida: 0 });
  const [serie, setSerie] = useState<{ t: number; total: number }[]>([{ t: 0, total: 0 }]);
  const [classes, setClasses] = useState<Partial<Record<DetClass, number>>>({});
  const [drag, setDrag] = useState(false);
  const pes = useRef(new Map<number, Pt>());
  const dentroDesde = useRef(new Map<number, number>());
  const alertados = useRef(new Set<number>());
  const contRef = useRef(cont);
  contRef.current = cont;
  const inicio = useRef(performance.now());
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);
  useEffect(() => {
    if (!src && !stream) return;
    const id = setInterval(() => {
      setSerie((s) => [...s.slice(-60), { t: Math.round((performance.now() - inicio.current) / 1000), total: contRef.current.entrada + contRef.current.saida }]);
    }, 2000);
    return () => clearInterval(id);
  }, [src, stream]);

  const zerar = (): void => {
    setCont({ entrada: 0, saida: 0 });
    setSerie([{ t: 0, total: 0 }]);
    inicio.current = performance.now();
    pes.current.clear();
    dentroDesde.current.clear();
    alertados.current.clear();
  };
  const carregar = (file: File | undefined): void => {
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      toast.error("Envie um arquivo de vídeo (MP4 ou MOV).");
      return;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      toast.error(`O vídeo passa de ${MAX_MB} MB. Exporte um trecho menor do NVR.`);
      return;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    setSrc(URL.createObjectURL(file));
    zerar();
  };
  const webcam = async (): Promise<void> => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
      streamRef.current = s;
      setSrc(null);
      setStream(s);
      zerar();
    } catch {
      toast.error("Não foi possível abrir a webcam. Confira a permissão de câmera do navegador.");
    }
  };

  const onBoxes = useCallback(
    (boxes: Box[]): void => {
      const porClasse: Partial<Record<DetClass, number>> = {};
      const agora = performance.now();
      const vistos = new Set<number>();
      let ent = 0;
      let sai = 0;
      for (const b of boxes) {
        porClasse[b.cls] = (porClasse[b.cls] ?? 0) + 1;
        vistos.add(b.id);
        const pe: Pt = { x: b.x + b.w / 2, y: b.y + b.h };
        const antes = pes.current.get(b.id);
        const [a, c] = linha;
        if (antes && a && c) {
          const r = cruzamento(a, c, antes, pe);
          if (r === "entrada") ent += 1;
          else if (r === "saida") sai += 1;
        }
        pes.current.set(b.id, pe);
        if (zonaFechada && zona.length >= 3) {
          if (dentroDoPoligono(pe, zona)) {
            const desde = dentroDesde.current.get(b.id) ?? agora;
            dentroDesde.current.set(b.id, desde);
            if (agora - desde > PERMANENCIA_S * 1000 && !alertados.current.has(b.id)) {
              alertados.current.add(b.id);
              const modelo: Evento = {
                id: "", tipo: "TESTE", titulo: `Teste: ${b.cls} há mais de ${PERMANENCIA_S} s na zona desenhada (CAM-21)`, severidade: "alta",
                camera: "CAM-21", zona: "EXP", timestamp: "", confianca: b.score, objetos: [b.cls], sku_relacionado: null,
                quantidade_estimada: null, valor_estimado: 0, colaborador: null, status: "novo", validado_por: null, evidencias: { clip_s: 10, keyframes: 3 },
              };
              engine.injectAlert(modelo);
              engine.pushPhone({ hora: fmtTime(engine.realNow(), false), titulo: "🟠 AntiF · Alerta de teste", texto: modelo.titulo, botoes: ["Ver ao vivo"] });
              toast.warning("Alerta de teste disparado", { description: "Apareceu no feed do HUB e no celular do gerente." });
            }
          } else dentroDesde.current.delete(b.id);
        }
      }
      for (const id of pes.current.keys()) if (!vistos.has(id)) pes.current.delete(id);
      setClasses(porClasse);
      if (ent || sai) setCont((c) => ({ entrada: c.entrada + ent, saida: c.saida + sai }));
    },
    [linha, zona, zonaFechada],
  );

  const clique = (e: React.MouseEvent<HTMLDivElement>): void => {
    const r = e.currentTarget.getBoundingClientRect();
    const p: Pt = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    if (tool === "linha") {
      const nova = linha.length >= 2 ? [p] : [...linha, p];
      setLinha(nova);
      if (nova.length === 2) {
        setTool(null);
        zerar();
        toast.success("Linha virtual criada. Contando cruzamentos.");
      }
    } else if (tool === "zona") setZona((z) => [...z, p]);
  };

  const ativo = src !== null || stream !== null;
  const cam: Camera = {
    id: "CAM-21", nome: `Teste ${cfg.cliente.nomeCurto}`, zona: "EXP", modelo: "Vídeo enviado", resolucao: "1280x720", fps: 15, latencia_ms: 0,
    status: "online", video: "", analiticos: ["Linha virtual", "Zona"], ip: "local", nvr: "navegador", gravacao_dias: 0, privacidade_rostos: "desfoque ativo",
    ...(src ? { src } : {}),
  };
  const [a, b] = linha;

  return (
    <div className="flex flex-col gap-3">
      <PageTitle title={`Testar com câmera da ${cfg.cliente.nomeCurto}`} sub="Esta é a sua doca. Isto é IA rodando agora, não é vídeo editado." />
      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          {ativo ? (
            <div className="relative">
              <CameraFeed cam={cam} live priority stream={stream} onBoxes={onBoxes} />
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
                {a && b ? (
                  <>
                    <line x1={a.x * 100} y1={a.y * 100} x2={b.x * 100} y2={b.y * 100} stroke="var(--brand-yellow)" strokeWidth="0.7" strokeDasharray="2 1.2" vectorEffect="non-scaling-stroke" />
                    <circle cx={(a.x + b.x) * 50} cy={(a.y + b.y) * 50} r="1" fill="var(--brand-yellow)" />
                  </>
                ) : a ? <circle cx={a.x * 100} cy={a.y * 100} r="1" fill="var(--brand-yellow)" /> : null}
                {zona.length > 0 ? (
                  <polygon points={zona.map((p) => `${p.x * 100},${p.y * 100}`).join(" ")} fill="var(--crit)" fillOpacity={zonaFechada ? 0.15 : 0.05} stroke="var(--crit)" strokeWidth="0.5" strokeDasharray="1.5 1" />
                ) : null}
              </svg>
              {tool ? (
                <div className="absolute inset-0 z-30 cursor-crosshair" onClick={clique} role="presentation">
                  <span className="absolute left-1/2 top-2 -translate-x-1/2 rounded bg-ink/85 px-2 py-1 text-xs text-brand-yellow">
                    {tool === "linha" ? "Clique em dois pontos para desenhar a linha" : "Clique nos cantos da zona e depois em Fechar zona"}
                  </span>
                </div>
              ) : null}
            </div>
          ) : (
            <label
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); carregar(e.dataTransfer.files[0]); }}
              className={cn("flex aspect-video cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed bg-panel text-center", drag && "border-brand-yellow bg-accent")}
            >
              <Upload className="h-10 w-10 text-brand-yellow" />
              <div className="text-lg font-semibold">Arraste aqui um vídeo exportado do NVR</div>
              <div className="text-sm text-muted-foreground">MP4 ou MOV, até {MAX_MB} MB, ou clique para escolher o arquivo</div>
              <input type="file" accept="video/mp4,video/quicktime,video/*" className="sr-only" aria-label="Escolher vídeo" onChange={(e) => carregar(e.target.files?.[0])} />
            </label>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => void webcam()}><Video className="h-3.5 w-3.5" /> Usar webcam</Button>
            <Button size="sm" variant={tool === "linha" ? "default" : "secondary"} disabled={!ativo} onClick={() => { setLinha([]); setTool(tool === "linha" ? null : "linha"); }}><Minus className="h-3.5 w-3.5" /> Desenhar linha virtual</Button>
            <Button size="sm" variant={tool === "zona" ? "default" : "secondary"} disabled={!ativo} onClick={() => { setZona([]); setZonaFechada(false); setTool(tool === "zona" ? null : "zona"); }}><Hexagon className="h-3.5 w-3.5" /> Desenhar zona</Button>
            {tool === "zona" ? (
              <Button size="sm" disabled={zona.length < 3} onClick={() => { setZonaFechada(true); setTool(null); toast.success(`Zona criada. Permanência acima de ${PERMANENCIA_S} s dispara alerta de teste.`); }}>Fechar zona</Button>
            ) : null}
            {a && b ? <Button size="sm" variant="secondary" onClick={() => { setLinha([b, a]); zerar(); }}>Inverter sentido</Button> : null}
            <Button size="sm" variant="ghost" disabled={!ativo} onClick={() => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setStream(null); setSrc(null); setLinha([]); setZona([]); setZonaFechada(false); zerar(); }}><RotateCcw className="h-3.5 w-3.5" /> Trocar vídeo</Button>
            <Button
              size="sm" className="ml-auto" disabled={!src}
              onClick={() => { engine.addCamera(cam); toast.success("CAM-21 adicionada ao mosaico do HUB", { description: "Vale até recarregar a página: o vídeo fica só na memória deste navegador." }); }}
            >
              <Plus className="h-3.5 w-3.5" /> Salvar como câmera CAM-21
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">O vídeo é processado só neste navegador e não é enviado a nenhum servidor.</p>
        </div>
        <div className="flex flex-col gap-3">
          <Panel title="Cruzamentos da linha">
            <div className="grid grid-cols-2 gap-2">
              <Kpi label="Entradas" value={String(cont.entrada)} tone="var(--ok)" />
              <Kpi label="Saídas" value={String(cont.saida)} tone="var(--sev-alta)" />
            </div>
            <div className="mt-2">
              <ResponsiveContainer width="100%" height={130}>
                <LineChart data={serie} margin={{ top: 6, right: 6, bottom: 0, left: -28 }}>
                  <XAxis dataKey="t" tick={{ fontSize: 9, fill: "var(--dim)" }} tickLine={false} axisLine={{ stroke: "var(--border)" }} unit="s" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 9, fill: "var(--dim)" }} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "var(--panel-2)", border: "1px solid var(--border)", fontSize: 11 }} formatter={(v: number) => [v, "Cruzamentos"]} labelFormatter={(l: number) => `${l} s`} />
                  <Line type="stepAfter" dataKey="total" stroke="var(--brand-yellow)" strokeWidth={2} dot={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            {!a || !b ? <p className="text-[11px] text-dim">Desenhe uma linha para começar a contar.</p> : null}
          </Panel>
          <Panel title="Detecções agora, por classe">
            {Object.keys(classes).length === 0 ? (
              <p className="text-xs text-dim">{ativo ? "Nenhuma pessoa ou veículo no quadro neste momento." : "Envie um vídeo para ver as detecções."}</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {Object.entries(classes).map(([c, n]) => (
                  <li key={c} className="flex justify-between text-sm"><span>{c}</span><span className="font-mono">{n}</span></li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[10px] text-dim">Modelo aberto COCO-SSD, que reconhece pessoas e veículos. Caixas, paletes e empilhadeiras entram com o modelo AntiF treinado na implantação.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

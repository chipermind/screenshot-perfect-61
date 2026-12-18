import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { cameras, eventos } from "@/data";
import { useConfig } from "@/config/formaggio";
import { engine, useEngine } from "@/sim/engine";
import { CHECKLIST_VISITA, PASSOS, type CenaId } from "@/sim/presentation";
import { KPI_ITEMS } from "@/data/kpiView";
import { AntifLogo, ClienteLogo, SitecomLogo } from "./Brand";
import { Boot } from "./Boot";
import { CameraFeed } from "./CameraFeed";
import { NightReplayView } from "./NightReplay";
import { PhoneMock } from "./PhoneMock";
import { ColdChart, ErpCross, RoiPanel } from "./widgets";
import { Kpi, SevBadge, StatusBadge } from "./kit";

const cam = (id: string) => cameras.find((c) => c.id === id) ?? cameras[0];
const OC1 = eventos[0];
const OC2 = eventos[1];

function Cena({ id, t, paused }: { id: CenaId; t: number; paused: boolean }) {
  const cfg = useConfig();
  const phone = useEngine((s) => s.phone.items);
  const cam08 = cam("CAM-08");
  const cam14 = cam("CAM-14");
  const cam07 = cam("CAM-07");
  if (!cam08 || !cam14 || !cam07 || !OC1 || !OC2) return null;

  switch (id) {
    case "abertura":
      return t < 5.2 ? (
        <Boot curto />
      ) : (
        <div className="mx-auto flex h-full max-w-6xl flex-col justify-center gap-4">
          <div className="animate-rise">
            <div className="text-3xl font-semibold tracking-tight">
              {cfg.usuario.saudacao} · {cfg.cliente.nomeCurto}
            </div>
            <div className="text-sm text-muted-foreground">{cfg.cliente.unidade} · 20 câmeras · 2 galpões · 5 docas de expedição</div>
          </div>
          <div className="grid grid-cols-6 gap-2">
            {KPI_ITEMS.map((k) => (
              <Kpi key={k.label} label={k.label} value={k.value} hint={k.hint} {...(k.tone ? { tone: k.tone } : {})} />
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {["CAM-08", "CAM-07", "CAM-12"].map((c) => {
              const x = cam(c);
              return x ? <CameraFeed key={c} cam={x} toolbar={false} priority /> : null;
            })}
          </div>
        </div>
      );
    case "comparar":
      return (
        <Centro titulo="As mesmas câmeras. Outro olhar.">
          <CameraFeed cam={cam08} toolbar={false} priority comparePos={50 + 38 * Math.sin(t * 0.75)} />
        </Centro>
      );
    case "caso1": {
      const contagem = t < 3 ? 12 : t < 4.5 ? 13 : t < 6 ? 14 : 15;
      return (
        <Centro titulo="Caso 1 · Doca D5 · 17/12/2026 às 21:47">
          <CameraFeed cam={cam08} toolbar={false} priority caso={{ contagem, wms: 12, alerta: contagem > 12 }} />
        </Centro>
      );
    }
    case "celular":
      return (
        <div className="flex h-full items-center justify-center gap-10">
          <div className="w-[52%]">
            <CameraFeed cam={cam08} toolbar={false} priority caso={{ contagem: 15, wms: 12, alerta: true }} />
          </div>
          <PhoneMock items={phone} onAction={() => undefined} className="scale-110" />
        </div>
      );
    case "ocorrencia": {
      const c = OC1.cruzamento_erp;
      const linha = [
        { cam: "CAM-08", hora: "21:47:12", txt: "3 caixas cruzam a linha da D5" },
        { cam: "CAM-17", hora: "21:49:30", txt: "Conferência fecha a carga com 12" },
        { cam: "CAM-01", hora: "22:03:00", txt: "Placa PCX-4F21 sai pela portaria" },
      ];
      return (
        <div className="mx-auto flex h-full max-w-6xl flex-col justify-center gap-4">
          <div className="flex items-center gap-2">
            <span className="font-mono text-2xl font-semibold">{OC1.id}</span>
            <SevBadge sev={OC1.severidade} />
            <StatusBadge status={OC1.status} />
            <span className="text-sm text-muted-foreground">{OC1.titulo}</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {linha.map((l, i) => {
              const x = cam(l.cam);
              return x && t > 1 + i * 1.6 ? (
                <div key={l.cam} className="animate-rise">
                  <CameraFeed cam={x} toolbar={false} priority={i === 0} />
                  <div className="mt-1 font-mono text-xs">
                    <b className="text-brand-yellow">{l.hora}</b> · {l.txt}
                  </div>
                </div>
              ) : (
                <div key={l.cam} />
              );
            })}
          </div>
          {c ? <ErpCross c={c} reveal={Math.max(0, Math.floor((t - 6) / 1.3) + 1)} /> : null}
          <p className="text-xs text-muted-foreground">A IA apoia a decisão. Toda ocorrência exige validação humana.</p>
        </div>
      );
    }
    case "caso2":
      return (
        <div className="mx-auto grid h-full max-w-6xl grid-cols-2 items-center gap-5">
          <div>
            <div className="mb-2 text-sm font-semibold text-muted-foreground">Caso 2 · Câmara de congelados · 18/12/2026 às 03:24</div>
            <CameraFeed cam={cam14} toolbar={false} priority />
          </div>
          <div className="rounded-lg border bg-panel p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Temperatura da câmara −18 °C</div>
            <ColdChart telemetria={OC2.telemetria ?? []} progress={Math.min(1, t / 8)} height={260} />
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              <Kpi label="Porta aberta" value="11 min" tone="var(--sev-alta)" />
              <Kpi label="Pico" value="−9,1 °C" tone="var(--crit)" />
              <Kpi label="Estoque preservado" value="R$ 86,4 mil" tone="var(--ok)" />
            </div>
          </div>
        </div>
      );
    case "noite":
      return <NightReplayView duration={15} paused={paused} />;
    case "ia":
      return (
        <Centro titulo="IA real rodando neste navegador (TensorFlow.js)">
          <CameraFeed cam={cam07} toolbar={false} priority live />
        </Centro>
      );
    case "roi":
      return (
        <div className="mx-auto flex h-full max-w-5xl flex-col justify-center gap-3">
          <div className="text-xl font-semibold">Retorno potencial · plano Operação</div>
          <RoiPanel compact />
        </div>
      );
    case "fim":
      return (
        <div className="mx-auto flex h-full max-w-3xl flex-col items-center justify-center gap-6 text-center">
          <div className="flex items-center gap-6">
            <ClienteLogo className="h-20 w-20" />
            <span className="text-2xl text-dim">×</span>
            <SitecomLogo className="text-2xl" />
          </div>
          <div className="text-3xl font-semibold tracking-tight">Próximo passo: visita técnica ao CD {cfg.cliente.nomeCurto}</div>
          <ol className="w-full space-y-1.5 text-left">
            {CHECKLIST_VISITA.map((item, i) => (
              <li key={item} className="animate-rise flex items-center gap-3 rounded-md border bg-panel px-3 py-2 text-sm" style={{ animationDelay: `${i * 0.25}s` }}>
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-yellow font-mono text-xs font-bold text-primary-foreground">{i + 1}</span>
                {item}
              </li>
            ))}
          </ol>
          <div className="text-[11px] text-dim">Cenários ilustrativos · dados reais após a implantação</div>
        </div>
      );
  }
}

function Centro({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <div className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">{titulo}</div>
      <div className="w-full max-w-[min(1100px,calc((100vh-240px)*16/9))]">{children}</div>
    </div>
  );
}

// Notas de fala para o modo apresentador (?apresentador=1).
const NOTAS: Record<CenaId, string> = {
  abertura: "Deixe o boot rodar em silêncio. Primeira fala: “Isto aqui é o CD de vocês visto por uma IA.”",
  comparar: "Reforce que não há troca de câmeras: o AntiF lê o NVR existente.",
  caso1: "Aponte a contagem subindo de 12 para 15 e a linha virtual ficando vermelha.",
  celular: "O alerta chega em segundos, com a imagem. Compare com descobrir no inventário.",
  ocorrencia: "Pause (Espaço) no cruzamento e pergunte: “Hoje, quanto tempo vocês levariam para descobrir essas 3 caixas?”",
  caso2: "“Perda não é só furto.” Mostre a subida até −9,1 °C e o lote preservado.",
  noite: "A madrugada inteira em 15 segundos. Destaque: nenhuma câmera offline.",
  ia: "Mostre o selo com a latência medida. Convide a testar com um vídeo deles.",
  roi: "Não prometa percentual. O ROI é simulação; use os números que eles sugerirem.",
  fim: "Agende a visita técnica. Lembre: cenários ilustrativos, dados reais após a implantação.",
};

export function PresentationOverlay() {
  const pres = useEngine((s) => s.pres);
  const [t, setT] = useState(0);
  const acc = useRef(0);
  const passo = PASSOS[pres.step];
  const apresentador = useMemo(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("apresentador") === "1", []);

  // Entrada em cada passo: fixa o relógio da cena e dispara o que o roteiro pede.
  useEffect(() => {
    if (!pres.active || !passo) return;
    acc.current = 0;
    setT(0);
    engine.setScene(passo.cena ? Date.parse(passo.cena) : null);
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (passo.id === "celular") timer = setTimeout(() => engine.pushScriptedPhone(0), 1800);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [pres.active, pres.step, passo]);

  useEffect(() => {
    if (!pres.active || pres.paused || !passo) return;
    let last = performance.now();
    const id = setInterval(() => {
      const n = performance.now();
      acc.current += (n - last) / 1000;
      last = n;
      setT(acc.current);
      if (acc.current >= passo.duracao) {
        if (pres.step < PASSOS.length - 1) engine.goToStep(pres.step + 1, PASSOS.length);
        else acc.current = passo.duracao;
      }
    }, 100);
    return () => clearInterval(id);
  }, [pres.active, pres.paused, pres.step, passo]);

  useEffect(() => {
    if (!pres.active) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "ArrowRight") engine.goToStep(Math.min(pres.step + 1, PASSOS.length - 1), PASSOS.length);
      else if (e.key === "ArrowLeft") engine.goToStep(pres.step - 1, PASSOS.length);
      else if (e.key === " ") {
        e.preventDefault();
        engine.togglePause();
      } else if (e.key === "Escape") engine.stopPresentation();
      else if (/^[1-9]$/.test(e.key)) engine.goToStep(Number(e.key) - 1, PASSOS.length);
      else if (e.key === "0") engine.goToStep(9, PASSOS.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pres.active, pres.step]);

  if (!pres.active || !passo) return null;
  const total = PASSOS.reduce((a, p) => a + p.duracao, 0);
  const antes = PASSOS.slice(0, pres.step).reduce((a, p) => a + p.duracao, 0);
  const progresso = (antes + Math.min(t, passo.duracao)) / total;

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-background" role="dialog" aria-label="Modo apresentação">
      <div className="h-1 shrink-0 bg-secondary">
        <div className="h-full bg-brand-yellow transition-[width] duration-150" style={{ width: `${progresso * 100}%` }} />
      </div>
      <div className="flex shrink-0 items-center gap-3 px-4 py-2">
        <AntifLogo className="text-base" />
        <span className="font-mono text-[11px] text-muted-foreground">
          {pres.step + 1}/{PASSOS.length} · {passo.titulo}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <CtlBtn label="Passo anterior" onClick={() => engine.goToStep(pres.step - 1, PASSOS.length)}><ChevronLeft className="h-4 w-4" /></CtlBtn>
          <CtlBtn label={pres.paused ? "Continuar" : "Pausar"} onClick={() => engine.togglePause()}>
            {pres.paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </CtlBtn>
          <CtlBtn label="Próximo passo" onClick={() => engine.goToStep(Math.min(pres.step + 1, PASSOS.length - 1), PASSOS.length)}><ChevronRight className="h-4 w-4" /></CtlBtn>
          <CtlBtn label="Sair da apresentação" onClick={() => engine.stopPresentation()}><X className="h-4 w-4" /></CtlBtn>
        </div>
      </div>
      <div key={pres.step} className="min-h-0 flex-1 overflow-hidden px-6 pb-2">
        <Cena id={passo.id} t={t} paused={pres.paused} />
      </div>
      <div className="shrink-0 px-6 pb-5">
        <div className="mx-auto max-w-5xl rounded-md border-l-4 border-l-brand-red bg-navy/90 px-5 py-3 text-xl font-medium leading-snug">
          {passo.legenda}
          {passo.id === "roi" ? <span className="ml-2 text-xs text-warn">Simulação ilustrativa, não representa garantia de resultado.</span> : null}
        </div>
        {apresentador ? (
          <div className="mx-auto mt-2 flex max-w-5xl items-center gap-3 rounded-md border bg-panel px-4 py-2 text-xs text-muted-foreground">
            <span className="font-mono text-brand-yellow">{Math.floor((antes + t) / 60)}:{String(Math.floor((antes + t) % 60)).padStart(2, "0")}</span>
            <span>Nota de fala: {NOTAS[passo.id]}</span>
          </div>
        ) : (
          <div className="mt-1 text-center text-[10px] text-dim">→ próximo · ← anterior · Espaço pausa · Esc sai · 1–9 pula para o passo</div>
        )}
      </div>
    </div>
  );
}

function CtlBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="rounded-md border bg-panel p-1.5 text-muted-foreground hover:text-foreground">
      {children}
    </button>
  );
}

// Motor de simulação da demo: relógio, fila de eventos e barramento que todas as telas escutam.
// Tudo aqui é estado local de demonstração (modo mock). Nada é gravado em servidor.
import { useEffect, useState, useSyncExternalStore } from "react";
import { eventos, kpis, notificacoes, type Camera, type Evento, type PhoneNotif, type StatusOc } from "@/data";
import { alertChime } from "@/lib/sound";
import { fmtTime } from "@/lib/format";

export const DEMO_START = Date.parse("2026-12-18T08:20:00-03:00");
const BOOT_KEY = "antif.boot.v2";
const MAX_ALERTS = 40;

export interface AuditItem {
  quando: number;
  quem: string;
  acao: string;
}

export interface EngineState {
  alerts: Evento[];
  overrides: Record<string, { status: StatusOc; motivo: string }>;
  audit: Record<string, AuditItem[]>;
  comments: Record<string, { quando: number; texto: string }[]>;
  bonus: number;
  extraCams: Camera[];
  phone: { visible: boolean; items: (PhoneNotif & { key: number })[] };
  replay: { duration: number } | null;
  pres: { active: boolean; step: number; paused: boolean };
  boot: "pending" | "running" | "done";
  sceneTime: number | null;
  sound: boolean;
  unread: number;
  faceBlur: boolean;
}

const initial: EngineState = {
  alerts: [],
  overrides: {},
  audit: {},
  comments: {},
  bonus: 0,
  extraCams: [],
  phone: { visible: false, items: [] },
  replay: null,
  pres: { active: false, step: 0, paused: false },
  boot: "pending",
  sceneTime: null,
  sound: true,
  unread: 0,
  faceBlur: true,
};

// Modelos de alerta para o feed ao vivo: reaproveita os tipos do histórico, com horário de agora.
const POOL = eventos.slice(2).filter((e) => e.tipo !== "OBSTRUCAO_CAMERA");

class Engine {
  private state: EngineState = initial;
  private listeners = new Set<() => void>();
  private startReal = 0;
  private started = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  private notifKey = 0;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getState = (): EngineState => this.state;

  private set(patch: Partial<EngineState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  /** Liga o relógio e a fila de eventos. Só no navegador. */
  start(): void {
    if (this.started) return;
    this.started = true;
    this.startReal = Date.now();
    let boot: EngineState["boot"] = "running";
    try {
      if (window.localStorage.getItem(BOOT_KEY) === "1") boot = "done";
    } catch {
      // armazenamento indisponível: roda a abertura
    }
    this.set({ boot });
    this.schedule(12000 + Math.random() * 8000);
  }

  private schedule(ms: number): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      // Durante a apresentação o roteiro manda; o feed espontâneo pausa.
      if (!this.state.pres.active && this.state.boot === "done") this.injectAlert();
      this.schedule(25000 + Math.random() * 35000);
    }, ms);
  }

  /** Relógio da demo, sem a cena fixada. */
  realNow(): number {
    return DEMO_START + (this.started ? Date.now() - this.startReal : 0);
  }
  /** Relógio exibido: a cena fixada (modo apresentação) ou o relógio da demo. */
  now(): number {
    return this.state.sceneTime ?? this.realNow();
  }

  /** R$ protegidos hoje: sobe de R$ 0,10 a R$ 0,40 por segundo e salta a cada alerta validado. Nunca diminui. */
  protegidos(): number {
    const t = Math.max(0, (this.realNow() - DEMO_START) / 1000);
    return kpis.rs_protegidos_hoje_inicio + 0.25 * t + 0.15 * 7 * (1 - Math.cos(t / 7)) + this.state.bonus;
  }

  injectAlert(template?: Evento): Evento {
    const base = template ?? POOL[(this.seq * 7 + 3) % POOL.length] ?? eventos[0];
    if (!base) throw new Error("Sem modelos de alerta");
    this.seq += 1;
    const alerta: Evento = {
      ...base,
      id: `OC-${27000 + this.seq}`,
      timestamp: new Date(this.realNow()).toISOString(),
      status: "novo",
      validado_por: null,
    };
    this.set({
      alerts: [alerta, ...this.state.alerts].slice(0, MAX_ALERTS),
      unread: this.state.unread + 1,
    });
    if (alerta.severidade === "crítica" || alerta.severidade === "alta") {
      if (this.state.sound) alertChime();
    }
    if (alerta.severidade === "crítica") {
      this.pushPhone({
        hora: fmtTime(this.realNow(), false),
        titulo: "🔴 AntiF · CRÍTICO",
        texto: alerta.titulo,
        botoes: ["Ver ao vivo", "Abrir ocorrência"],
        camera: alerta.camera,
        ocorrencia: alerta.id,
      });
    }
    return alerta;
  }

  setStatus(oc: Evento, status: StatusOc, motivo: string, quem: string): void {
    const anterior = this.state.overrides[oc.id]?.status ?? oc.status;
    const acao =
      status === "confirmado"
        ? `Validou a ocorrência. Motivo: ${motivo}`
        : status === "descartado"
          ? `Descartou como falso positivo (vai para o retreino do modelo). Motivo: ${motivo}`
          : status === "em_analise"
            ? "Abriu análise"
            : "Reabriu";
    this.set({
      overrides: { ...this.state.overrides, [oc.id]: { status, motivo } },
      bonus: status === "confirmado" && anterior !== "confirmado" ? this.state.bonus + oc.valor_estimado : this.state.bonus,
    });
    this.addAudit(oc.id, quem, acao);
  }

  addAudit(id: string, quem: string, acao: string): void {
    const lista = this.state.audit[id] ?? [];
    this.set({ audit: { ...this.state.audit, [id]: [...lista, { quando: this.realNow(), quem, acao }] } });
  }

  addComment(id: string, texto: string, quem: string): void {
    const lista = this.state.comments[id] ?? [];
    this.set({ comments: { ...this.state.comments, [id]: [...lista, { quando: this.realNow(), texto }] } });
    this.addAudit(id, quem, "Comentou na ocorrência");
  }

  pushPhone(n: PhoneNotif): void {
    this.notifKey += 1;
    this.set({
      phone: { visible: true, items: [{ ...n, key: this.notifKey }, ...this.state.phone.items].slice(0, 4) },
    });
    if (this.state.sound) alertChime();
  }
  /** Notificação do roteiro (notificacoes_celular.json). */
  pushScriptedPhone(index: number): void {
    const n = notificacoes[index];
    if (!n) return;
    const extra: Partial<PhoneNotif> =
      index === 0
        ? { camera: "CAM-08", ocorrencia: "OC-26999" }
        : index === 1
          ? { camera: "CAM-14", ocorrencia: "OC-26998" }
          : {};
    this.pushPhone({ ...n, ...extra });
  }
  setPhoneVisible(visible: boolean): void {
    this.set({ phone: { ...this.state.phone, visible } });
  }
  clearPhone(): void {
    this.set({ phone: { visible: this.state.phone.visible, items: [] } });
  }

  openReplay(duration: number): void {
    this.set({ replay: { duration } });
  }
  closeReplay(): void {
    this.set({ replay: null });
  }

  setScene(time: number | null): void {
    if (this.state.sceneTime !== time) this.set({ sceneTime: time });
  }

  startPresentation(): void {
    this.set({ pres: { active: true, step: 0, paused: false }, phone: { visible: false, items: [] }, replay: null });
  }
  stopPresentation(): void {
    this.set({ pres: { active: false, step: 0, paused: false }, sceneTime: null, phone: { visible: false, items: [] } });
  }
  goToStep(step: number, total: number): void {
    if (step >= total) {
      this.stopPresentation();
      return;
    }
    this.set({ pres: { ...this.state.pres, step: Math.max(0, step) }, phone: { visible: false, items: [] } });
  }
  togglePause(): void {
    this.set({ pres: { ...this.state.pres, paused: !this.state.pres.paused } });
  }

  finishBoot(): void {
    try {
      window.localStorage.setItem(BOOT_KEY, "1");
    } catch {
      // segue sem lembrar
    }
    this.set({ boot: "done" });
  }
  replayBoot(): void {
    this.set({ boot: "running" });
  }

  addCamera(cam: Camera): void {
    this.set({ extraCams: [...this.state.extraCams.filter((c) => c.id !== cam.id), cam] });
  }
  markRead(): void {
    if (this.state.unread !== 0) this.set({ unread: 0 });
  }
  toggleSound(): void {
    this.set({ sound: !this.state.sound });
  }
  setFaceBlur(on: boolean): void {
    this.set({ faceBlur: on });
  }
}

export const engine = new Engine();

export function useEngine<T>(selector: (s: EngineState) => T): T {
  return useSyncExternalStore(
    engine.subscribe,
    () => selector(engine.getState()),
    () => selector(engine.getState()),
  );
}

/** Relógio da demo, atualizado a cada `ms`. */
export function useNow(ms = 1000): number {
  const scene = useEngine((s) => s.sceneTime);
  const [now, setNow] = useState(() => engine.now());
  useEffect(() => {
    setNow(engine.now());
    const id = setInterval(() => setNow(engine.now()), ms);
    return () => clearInterval(id);
  }, [ms, scene]);
  return now;
}

let memoKey: EngineState | null = null;
let memoList: Evento[] = [];
function listar(s: EngineState): Evento[] {
  if (memoKey === s) return memoList;
  memoKey = s;
  memoList = [...s.alerts, ...eventos].map((e) => {
    const o = s.overrides[e.id];
    return o ? { ...e, status: o.status } : e;
  });
  return memoList;
}
/** Todas as ocorrências (ao vivo + histórico), já com as decisões tomadas na sessão. */
export function useOcorrencias(): Evento[] {
  return useEngine(listar);
}

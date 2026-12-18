import { useEffect, useState } from "react";
import { cameras } from "@/data";
import { getConfig, turnoEm, useConfig } from "@/config/formaggio";
import { engine, useEngine } from "@/sim/engine";
import { getNoiseUrl } from "@/lib/frames";
import { hourOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AntifLogo } from "./Brand";
import { FrameThumb } from "./FrameThumb";

const T_LINHAS = [900, 1700, 2500] as const;
const T_GRID = 3200;
const T_STEP = 150;
const T_IA = T_GRID + 20 * T_STEP + 300;
const T_SAUDACAO = T_IA + 900;
const T_FIM = T_SAUDACAO + 1500;

export function turnoAtualLabel(now: number): string {
  const d = new Date(now);
  const minutos = hourOf(now) * 60 + d.getMinutes();
  const t = turnoEm(getConfig().turnos, minutos);
  return t ? `${t.nome} · ${t.inicio}–${t.fim}` : "";
}

/** Abertura cinematográfica (cerca de 8 s), pulável com clique. */
export function Boot({ curto = false }: { curto?: boolean }) {
  const boot = useEngine((s) => s.boot);
  const cfg = useConfig();
  const [ms, setMs] = useState(0);
  const [noise, setNoise] = useState("");
  const ativo = boot === "running" || curto;

  useEffect(() => {
    if (!ativo) return;
    setNoise(getNoiseUrl());
    const start = performance.now() - (curto ? T_GRID - 400 : 0);
    const id = setInterval(() => {
      const e = performance.now() - start;
      setMs(e);
      if (e >= T_FIM && !curto) engine.finishBoot();
    }, 80);
    return () => clearInterval(id);
  }, [ativo, curto]);

  if (!ativo) return null;
  const linhas = [
    `Conectando ao CD ${cfg.cliente.nomeCurto} · Galpões 6 e 7 · Recife/PE…`,
    "NVR-01 ✓  NVR-02 ✓  EDGE-01 ✓  EDGE-02 ✓",
    "Carregando modelos: Detect v3.4 · Track v2.1 · Count v1.8 · Behavior v1.3 · LPR v2.0",
  ];
  const saudacao = ms >= T_SAUDACAO;

  return (
    <div
      className={cn("flex flex-col items-center justify-center gap-5 bg-ink p-6", curto ? "h-full w-full" : "fixed inset-0 z-[70] cursor-pointer")}
      onClick={curto ? undefined : () => engine.finishBoot()}
      role="presentation"
    >
      <AntifLogo draw className="text-4xl" />
      <div className="h-[58px] w-full max-w-3xl font-mono text-xs leading-relaxed text-ok">
        {linhas.map((l, i) => (ms >= (T_LINHAS[i] ?? 0) ? <div key={l} className="animate-rise truncate">&gt; {l}</div> : null))}
      </div>
      <div className="grid w-full max-w-4xl grid-cols-5 gap-1.5">
        {cameras.map((cam, i) => {
          const on = ms >= T_GRID + i * T_STEP;
          return (
            <div key={cam.id} className="relative aspect-video overflow-hidden rounded-sm border bg-panel">
              {on ? <FrameThumb videoKey={cam.video} t={4} className="animate-rise h-full w-full rounded-none" /> : null}
              <div
                className="animate-grain pointer-events-none absolute -inset-6 transition-opacity duration-500"
                style={{ backgroundImage: `url(${noise})`, opacity: on ? 0.25 : 1 }}
              />
              {ms >= T_IA ? (
                <div className="animate-rise absolute left-[30%] top-[28%] h-[48%] w-[26%] border border-brand-yellow">
                  <span className="absolute -top-2.5 left-0 bg-brand-yellow px-0.5 font-mono text-[7px] font-semibold text-primary-foreground">IA</span>
                </div>
              ) : null}
              <div className="osd-shadow absolute inset-x-1 top-0.5 truncate font-mono text-[8px] text-foreground">
                {cam.id} · {cfg.nomesCameras[cam.id] ?? cam.nome}
              </div>
            </div>
          );
        })}
      </div>
      <div className="h-14 text-center">
        {saudacao ? (
          <div className="animate-rise">
            <div className="text-2xl font-semibold tracking-tight">
              {cfg.usuario.saudacao} · {cfg.cliente.nomeCurto}
            </div>
            <div className="mt-1 font-mono text-xs text-muted-foreground">{turnoAtualLabel(engine.realNow())}</div>
          </div>
        ) : (
          <div className="font-mono text-[11px] text-dim">{curto ? "" : "Clique para pular a abertura"}</div>
        )}
      </div>
    </div>
  );
}

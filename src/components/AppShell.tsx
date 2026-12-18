import { useEffect, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Activity, Bell, Box, Camera, Cpu, FileBarChart, LayoutDashboard, Newspaper, Play, Settings, ShieldAlert, Smartphone,
  Snowflake, Truck, Upload, Volume2, VolumeX, ClipboardCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useConfig } from "@/config/formaggio";
import { engine, useEngine, useNow, useOcorrencias } from "@/sim/engine";
import { fmtDate, fmtTime, fmtWeekday, relTime } from "@/lib/format";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AntifLogo, ClienteLogo } from "./Brand";
import { Boot, turnoAtualLabel } from "./Boot";
import { Odometer } from "./Odometer";
import { PhoneOverlay } from "./PhoneMock";
import { NightReplayOverlay } from "./NightReplay";
import { PresentationOverlay } from "./Presentation";
import { SevBadge } from "./kit";

const NAV = [
  { to: "/", label: "HUB", icon: LayoutDashboard },
  { to: "/gemeo", label: "Gêmeo digital", icon: Box },
  { to: "/cameras", label: "Câmeras", icon: Camera },
  { to: "/ocorrencias", label: "Ocorrências", icon: ShieldAlert },
  { to: "/expedicao", label: "Expedição", icon: Truck },
  { to: "/cadeia-fria", label: "Cadeia fria", icon: Snowflake },
  { to: "/auditoria", label: "Auditoria", icon: ClipboardCheck },
  { to: "/core", label: "AntiF Core", icon: Cpu },
  { to: "/inteligencia", label: "Inteligência", icon: Newspaper },
  { to: "/relatorios", label: "Relatórios", icon: FileBarChart },
  { to: "/testar", label: "Testar com sua câmera", icon: Upload },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
] as const;

function Sino() {
  const unread = useEngine((s) => s.unread);
  const ocs = useOcorrencias();
  const now = useNow(5000);
  const ultimas = [...ocs].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).slice(0, 6);
  return (
    <DropdownMenu onOpenChange={(o) => o && engine.markRead()}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label="Alertas" className="relative rounded-md border bg-panel p-1.5 text-muted-foreground hover:text-foreground">
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-crit px-1 font-mono text-[9px] font-bold text-destructive-foreground">
              {unread}
            </span>
          ) : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel className="text-xs">Últimos alertas</DropdownMenuLabel>
        {ultimas.map((e) => (
          <DropdownMenuItem key={e.id} asChild>
            <Link to="/ocorrencias" search={{ oc: e.id }} className="flex flex-col items-start gap-0.5">
              <span className="flex w-full items-center gap-1.5">
                <SevBadge sev={e.severidade} />
                <span className="font-mono text-[10px] text-muted-foreground">{e.camera}</span>
                <span className="ml-auto font-mono text-[10px] text-dim">{relTime(Date.parse(e.timestamp), now)}</span>
              </span>
              <span className="line-clamp-2 text-xs">{e.titulo}</span>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Relogio() {
  const now = useNow(1000);
  return (
    <div className="text-right leading-tight">
      <div className="font-mono text-sm font-semibold tabular-nums">{fmtTime(now)}</div>
      <div className="text-[10px] capitalize text-muted-foreground">
        {fmtWeekday(now).replace("-feira", "")}, {fmtDate(now)}
      </div>
    </div>
  );
}

function Turno() {
  useConfig();
  const now = useNow(30000);
  return (
    <div className="hidden leading-tight xl:block">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Turno atual</div>
      <div className="font-mono text-xs">{turnoAtualLabel(now)}</div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const cfg = useConfig();
  const sound = useEngine((s) => s.sound);
  const phone = useEngine((s) => s.phone.visible);
  const boot = useEngine((s) => s.boot);
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    engine.start();
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "F9") engine.startPresentation();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="flex h-screen min-h-0 flex-col overflow-hidden bg-background text-foreground">
      <header className="flex h-14 shrink-0 items-center gap-4 border-b bg-sidebar px-3">
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <AntifLogo className="text-xl" />
          <span className="hidden text-[9px] font-semibold uppercase tracking-[0.18em] text-dim lg:inline">
            by Sitecom <span className="text-brand-yellow">AI</span>
          </span>
        </Link>
        <span className="h-7 w-px bg-border" />
        <div className="flex min-w-0 items-center gap-2">
          <ClienteLogo className="h-9 w-9 shrink-0" />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-semibold">{cfg.cliente.nome}</div>
            <div className="truncate text-[11px] text-muted-foreground">{cfg.cliente.unidade}</div>
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <Turno />
          <div className="hidden leading-tight md:block">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">R$ protegidos hoje</div>
            <Odometer className="text-sm text-brand-yellow" />
          </div>
          <Relogio />
          <span className="inline-flex items-center gap-1.5 rounded border border-crit/50 bg-crit/10 px-2 py-1 font-mono text-[10px] font-semibold text-crit">
            <span className="animate-blink">●</span> AO VIVO
          </span>
          <button type="button" aria-label={sound ? "Desligar som dos alertas" : "Ligar som dos alertas"} title="Som dos alertas" onClick={() => engine.toggleSound()} className="rounded-md border bg-panel p-1.5 text-muted-foreground hover:text-foreground">
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button type="button" aria-label="Celular do gerente" title="Celular do gerente" onClick={() => engine.setPhoneVisible(!phone)} className={cn("rounded-md border bg-panel p-1.5 hover:text-foreground", phone ? "text-brand-yellow" : "text-muted-foreground")}>
            <Smartphone className="h-4 w-4" />
          </button>
          <Sino />
          <button type="button" onClick={() => engine.startPresentation()} className="inline-flex items-center gap-1.5 rounded-md bg-brand-yellow px-3 py-1.5 text-xs font-bold text-primary-foreground hover:bg-brand-yellow/90">
            <Play className="h-3.5 w-3.5 fill-current" /> Apresentar
          </button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Navegação" className="flex w-[196px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r bg-sidebar p-2">
          {NAV.map((n) => {
            const ativo = n.to === "/" ? path === "/" : path.startsWith(n.to);
            const Icon = n.icon;
            return (
              <Link
                key={n.to}
                to={n.to}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2.5 py-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground",
                  ativo && "bg-accent font-semibold text-foreground shadow-[inset_2px_0_0_var(--brand-yellow)]",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{n.label}</span>
              </Link>
            );
          })}
          <div className="mt-auto flex items-center gap-2 rounded-md border bg-panel p-2">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-red font-mono text-[10px] font-bold text-destructive-foreground">{cfg.usuario.iniciais}</span>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-xs font-medium">{cfg.usuario.perfil}</div>
              <div className="flex items-center gap-1 truncate text-[10px] text-dim">
                <Activity className="h-3 w-3" /> perfil de demonstração
              </div>
            </div>
          </div>
        </nav>
        <main className="min-w-0 flex-1 overflow-y-auto p-4">{boot === "pending" ? null : children}</main>
      </div>
      <footer className="shrink-0 border-t bg-sidebar px-3 py-1 text-center text-[10px] text-dim">
        Ambiente de demonstração Sitecom AI · cenários simulados para a {cfg.cliente.nomeCurto} · v3.4.1
      </footer>
      <Boot />
      <PhoneOverlay />
      <NightReplayOverlay />
      <PresentationOverlay />
    </div>
  );
}

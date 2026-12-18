import { X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { cameras, type PhoneNotif } from "@/data";
import { engine, useEngine, useNow } from "@/sim/engine";
import { fmtTime } from "@/lib/format";
import { AntifMark } from "./Brand";
import { FrameThumb } from "./FrameThumb";
import { SIM } from "./kit";

export function PhoneMock({
  items,
  onAction,
  className,
}: {
  items: (PhoneNotif & { key: number })[];
  onAction: (n: PhoneNotif, botao: string) => void;
  className?: string;
}) {
  const now = useNow(1000);
  const newest = items[0]?.key ?? 0;
  return (
    <div
      key={newest}
      className={cn(
        "relative h-[500px] w-[250px] shrink-0 rounded-[38px] border-[7px] border-ink bg-linear-to-b from-navy to-ink shadow-2xl ring-1 ring-border",
        newest > 0 && "animate-shake",
        className,
      )}
    >
      <div className="absolute left-1/2 top-2 h-5 w-20 -translate-x-1/2 rounded-full bg-ink" />
      <div className="flex h-full flex-col overflow-hidden rounded-[30px] px-2.5 pb-3 pt-9">
        <div className="text-center">
          <div className="font-sans text-4xl font-light tabular-nums text-foreground">{fmtTime(now, false)}</div>
          <div className="text-[10px] text-muted-foreground">Gerência de Logística</div>
        </div>
        <div className="mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
          {items.length === 0 ? (
            <div className="mt-8 text-center text-[11px] text-dim">Nenhuma notificação nova</div>
          ) : null}
          {items.map((n, i) => {
            const cam = cameras.find((c) => c.id === n.camera);
            return (
              <div key={n.key} className={cn("rounded-2xl bg-foreground/10 p-2 backdrop-blur", i === 0 && "animate-drop-in")}>
                <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                  <AntifMark className="h-4 w-4" />
                  <span className="truncate font-semibold text-foreground">{n.titulo}</span>
                  <span className="ml-auto shrink-0 font-mono">{n.hora}</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-foreground">{n.texto}</p>
                {cam && i === 0 ? (
                  <FrameThumb videoKey={cam.video} t={6} mono className="mt-1.5" box={{ x: 0.36, y: 0.3, w: 0.3, h: 0.5 }} />
                ) : null}
                {i === 0 ? (
                  <div className="mt-1.5 flex gap-1.5">
                    {n.botoes.map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => onAction(n, b)}
                        className="flex-1 rounded-lg bg-foreground/15 px-1 py-1.5 text-[10px] font-semibold text-foreground hover:bg-foreground/25"
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        <div className="mx-auto mt-2 h-1 w-24 rounded-full bg-foreground/40" />
      </div>
    </div>
  );
}

/** Celular do gerente flutuando sobre o HUB. */
export function PhoneOverlay() {
  const phone = useEngine((s) => s.phone);
  const pres = useEngine((s) => s.pres.active);
  const navigate = useNavigate();
  if (!phone.visible || pres) return null;

  const onAction = (n: PhoneNotif, botao: string): void => {
    if (botao.startsWith("Ver") && n.camera) {
      void navigate({ to: "/cameras", search: { cam: n.camera } });
    } else if (botao === "Abrir ocorrência" && n.ocorrencia) {
      void navigate({ to: "/ocorrencias", search: { oc: n.ocorrencia } });
    } else if (botao === "Abrir resumo") {
      engine.openReplay(60);
    } else {
      toast.success(`${botao}: mensagem enviada ao supervisor do turno ${SIM}`);
    }
    engine.setPhoneVisible(false);
  };

  return (
    <div className="fixed bottom-8 right-4 z-40">
      <button
        type="button"
        aria-label="Fechar celular"
        onClick={() => engine.setPhoneVisible(false)}
        className="absolute -left-3 -top-3 z-10 rounded-full border bg-panel p-1 text-muted-foreground hover:text-foreground"
      >
        <X className="h-3.5 w-3.5" />
      </button>
      <PhoneMock items={phone.items} onAction={onAction} />
    </div>
  );
}

import { cn } from "@/lib/utils";
import { useConfig } from "@/config/formaggio";

export function AntifMark({ className, draw = false }: { className?: string; draw?: boolean }) {
  const anim = draw ? { strokeDasharray: 220, strokeDashoffset: 220, animation: "draw 1.1s ease-out forwards" } : undefined;
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M32 6 L56 18 V34 C56 47 45 56 32 60 C19 56 8 47 8 34 V18 Z"
        fill="var(--navy)"
        stroke="var(--brand-red)"
        strokeWidth="3"
        style={anim}
      />
      <path
        d="M20 34 a12 8 0 0 1 24 0 a12 8 0 0 1 -24 0z"
        fill="none"
        stroke="var(--brand-yellow)"
        strokeWidth="2.5"
        style={anim ? { ...anim, animationDelay: "0.35s" } : undefined}
      />
      <circle cx="32" cy="34" r="4" fill="var(--brand-yellow)" />
    </svg>
  );
}

export function AntifLogo({ className, draw = false }: { className?: string; draw?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <AntifMark className="h-[1.6em] w-[1.6em]" draw={draw} />
      <span className="font-extrabold tracking-wide">
        Anti<span className="text-brand-red">F</span>
      </span>
    </span>
  );
}

export function SitecomLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-extrabold tracking-[0.22em]", className)}>
      <svg viewBox="0 0 56 56" className="h-[1.5em] w-[1.5em]" aria-hidden="true">
        <rect x="1" y="1" width="54" height="54" rx="12" fill="var(--navy)" stroke="var(--brand-yellow)" strokeWidth="2" />
        <circle cx="28" cy="28" r="15" fill="none" stroke="var(--brand-yellow)" strokeWidth="2.5" />
        <circle cx="28" cy="28" r="6" fill="var(--brand-red)" />
        <path d="M28 4v8M28 44v8M4 28h8M44 28h8" stroke="var(--brand-yellow)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <span>
        SITECOM <span className="text-brand-yellow">AI</span>
      </span>
    </span>
  );
}

export function ClienteLogo({ className }: { className?: string }) {
  const cfg = useConfig();
  return (
    <img
      src={cfg.cliente.logo}
      alt={cfg.cliente.nome}
      className={cn("rounded-md bg-foreground object-contain p-0.5", className)}
    />
  );
}

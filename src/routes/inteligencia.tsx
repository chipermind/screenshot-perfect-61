import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { noticias } from "@/data";
import { perfil, useConfig } from "@/config/formaggio";
import { pageHead } from "@/lib/head";
import { PageTitle, Panel } from "@/components/kit";

export const Route = createFileRoute("/inteligencia")({
  head: () => pageHead("Inteligência", "Manchetes e estatísticas públicas sobre roubo e desvio de carga em Pernambuco e no Nordeste, com link para a fonte."),
  component: Inteligencia,
});

function dataBr(iso: string): string {
  const [a, m, d] = iso.split("-");
  return d ? `${d}/${m}/${a}` : `${m}/${a}`;
}

function Inteligencia() {
  const cfg = useConfig();
  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="Inteligência de risco" sub="Somente título, fonte, data e link de matérias públicas. O conteúdo fica na fonte." />
      <div className="grid grid-cols-4 gap-2">
        {noticias.estatisticas.map((e) => (
          <a key={e.rotulo} href={e.url} target="_blank" rel="noreferrer noopener" className="rounded-lg border bg-panel p-3 hover:border-muted-foreground">
            <div className="font-mono text-3xl font-semibold text-brand-yellow">{e.valor}</div>
            <div className="mt-1 text-xs leading-snug">{e.rotulo}</div>
            <div className="mt-1.5 flex items-center gap-1 text-[10px] text-dim"><ExternalLink className="h-3 w-3" /> {e.fonte}</div>
          </a>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] gap-3">
        <Panel title="Manchetes" bodyClassName="p-2">
          <ul className="flex flex-col gap-1.5">
            {noticias.manchetes.map((n) => (
              <li key={n.url} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border bg-panel-2 px-3 py-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-snug">{n.titulo}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">{n.fonte} · {dataBr(n.data)}</div>
                </div>
                <a href={n.url} target="_blank" rel="noreferrer noopener" className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-xs text-muted-foreground hover:text-foreground">
                  Ler na fonte <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Corredores de risco · Grande Recife e PE (mapa estilizado)">
          <svg viewBox="0 0 400 330" className="w-full" role="img" aria-label="Mapa estilizado do Grande Recife com BR-101 e BR-232">
            <rect width="400" height="330" rx="8" fill="var(--panel-2)" />
            <path d="M300,0 C312,60 296,120 318,170 C332,220 310,270 322,330 L400,330 L400,0 Z" fill="var(--info)" fillOpacity="0.12" />
            <text x="352" y="170" fontSize="10" fill="var(--info)" textAnchor="middle" transform="rotate(90 352 170)">OCEANO ATLÂNTICO</text>
            <path d="M262,8 C258,70 270,120 262,170 C254,220 268,270 258,322" fill="none" stroke="var(--crit)" strokeWidth="5" strokeOpacity="0.25" />
            <path d="M262,8 C258,70 270,120 262,170 C254,220 268,270 258,322" fill="none" stroke="var(--crit)" strokeWidth="2" className="animate-flow" />
            <text x="270" y="24" fontSize="11" fontWeight="700" fill="var(--crit)">BR-101</text>
            <path d="M8,190 C70,180 130,196 190,178 C222,170 244,172 264,168" fill="none" stroke="var(--sev-alta)" strokeWidth="5" strokeOpacity="0.25" />
            <path d="M8,190 C70,180 130,196 190,178 C222,170 244,172 264,168" fill="none" stroke="var(--sev-alta)" strokeWidth="2" className="animate-flow" />
            <text x="14" y="178" fontSize="11" fontWeight="700" fill="var(--sev-alta)">BR-232</text>
            {(
              [["Paulista", 276, 60], ["Olinda", 292, 104], ["Recife", 286, 156], ["Jaboatão", 252, 214], ["Cabo / Suape", 268, 282], ["Caruaru", 44, 206], ["Vitória de S. Antão", 150, 198]] as const
            ).map(([n, x, y]) => (
              <g key={n}>
                <circle cx={x} cy={y} r="3" fill="var(--muted-foreground)" />
                <text x={x - 6} y={y + 4} fontSize="9.5" fill="var(--muted-foreground)" textAnchor="end">{n}</text>
              </g>
            ))}
            <circle cx="290" cy="184" r="12" fill="none" stroke="var(--brand-yellow)" strokeWidth="2" className="animate-ping-ring" />
            <circle cx="290" cy="184" r="6" fill="var(--brand-yellow)" stroke="var(--ink)" strokeWidth="2" />
            <text x="302" y="198" fontSize="10" fontWeight="700" fill="var(--brand-yellow)">CD {cfg.cliente.nomeCurto}</text>
            <text x="302" y="209" fontSize="8.5" fill="var(--muted-foreground)">Imbiribeira</text>
          </svg>
          <p className="mt-1 text-[10px] text-dim">{perfil.endereco}. Mapa esquemático, fora de escala.</p>
        </Panel>
      </div>
      <p className="rounded-lg border-l-4 border-l-brand-red bg-navy px-4 py-3 text-base font-medium">
        O risco está na estrada e também dentro do CD. O AntiF cuida da parte que depende de vocês.
      </p>
    </div>
  );
}

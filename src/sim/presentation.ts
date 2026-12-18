// Roteiro do modo apresentação (cerca de 3 min). Máquina de estados: o passo atual vive em engine.pres.
export type CenaId =
  | "abertura"
  | "comparar"
  | "caso1"
  | "celular"
  | "ocorrencia"
  | "caso2"
  | "noite"
  | "ia"
  | "roi"
  | "fim";

export interface Passo {
  id: CenaId;
  titulo: string;
  legenda: string;
  duracao: number;
  /** Relógio da cena fixado (ISO), quando o passo reconta um caso. */
  cena?: string;
}

export const PASSOS: readonly Passo[] = [
  {
    id: "abertura",
    titulo: "Abertura",
    legenda:
      "Este é o CD da Formaggio visto pelo AntiF: 20 câmeras, 2 galpões, 5 docas de expedição, 24 horas por dia.",
    duracao: 13,
  },
  {
    id: "comparar",
    titulo: "CFTV × AntiF",
    legenda: "As mesmas câmeras que vocês já têm. A diferença é quem está olhando.",
    duracao: 12,
  },
  {
    id: "caso1",
    titulo: "Caso 1 · Doca D5",
    legenda: "21:47. Três caixas cruzam a doca sem leitura no coletor.",
    duracao: 13,
    cena: "2026-12-17T21:46:58-03:00",
  },
  {
    id: "celular",
    titulo: "Alerta no celular",
    legenda: "Em 2 segundos, o gerente sabe. Não no inventário do mês que vem.",
    duracao: 11,
    cena: "2026-12-17T21:47:14-03:00",
  },
  {
    id: "ocorrencia",
    titulo: "Ocorrência OC-26999",
    legenda: "A IA cruza vídeo, pedido e nota fiscal. O dossiê fica pronto para a auditoria.",
    duracao: 15,
    cena: "2026-12-17T22:03:10-03:00",
  },
  {
    id: "caso2",
    titulo: "Caso 2 · Congelados",
    legenda: "Perda não é só furto. Uma porta aberta de madrugada também custa caro.",
    duracao: 14,
    cena: "2026-12-18T03:24:40-03:00",
  },
  {
    id: "noite",
    titulo: "A noite passada",
    legenda: "Tudo o que aconteceu na madrugada, resumido antes do café.",
    duracao: 17,
  },
  {
    id: "ia",
    titulo: "IA real",
    legenda: "Isto não é animação. É IA rodando agora.",
    duracao: 12,
  },
  {
    id: "roi",
    titulo: "Retorno",
    legenda: "R$ 78.780 no primeiro ano. Economia hipotética de R$ 126.000.",
    duracao: 12,
  },
  {
    id: "fim",
    titulo: "Próximo passo",
    legenda: "Próximo passo: visita técnica ao CD Formaggio.",
    duracao: 20,
  },
];

// Checklist da visita técnica, conforme a proposta comercial.
export const CHECKLIST_VISITA: readonly string[] = [
  "Áreas críticas e pontos de maior exposição a perdas",
  "Câmeras existentes: resolução, ângulos e conectividade",
  "Processos de recebimento, armazenagem e expedição",
  "Sistemas em uso: ERP e WMS",
  "Integrações desejadas: alertas, relatórios e auditoria",
];

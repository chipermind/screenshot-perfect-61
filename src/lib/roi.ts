export interface Plano {
  id: "piloto" | "operacao" | "ampliada";
  nome: string;
  cameras: number;
  implantacao: number;
  mensalidade: number;
  recomendado: boolean;
}

// Planos da proposta comercial Sitecom AI × Formaggio.
export const PLANOS: readonly Plano[] = [
  { id: "piloto", nome: "Piloto", cameras: 8, implantacao: 9900, mensalidade: 1990, recomendado: false },
  { id: "operacao", nome: "Operação", cameras: 20, implantacao: 24900, mensalidade: 4490, recomendado: true },
  { id: "ampliada", nome: "Operação ampliada", cameras: 40, implantacao: 49900, mensalidade: 8900, recomendado: false },
];

export const ROI_PADRAO = { perdaMensal: 30000, reducao: 0.35 } as const;

export interface RoiResultado {
  economiaMensal: number;
  economiaAnual: number;
  investimentoAno1: number;
  beneficioLiquido: number;
  paybackMeses: number | null;
}

export function calcularRoi(plano: Plano, perdaMensal: number, reducao: number): RoiResultado {
  const perda = Math.max(0, perdaMensal);
  const red = Math.min(1, Math.max(0, reducao));
  const economiaMensal = perda * red;
  const economiaAnual = economiaMensal * 12;
  const investimentoAno1 = plano.implantacao + plano.mensalidade * 12;
  const ganhoMensal = economiaMensal - plano.mensalidade;
  return {
    economiaMensal,
    economiaAnual,
    investimentoAno1,
    beneficioLiquido: economiaAnual - investimentoAno1,
    paybackMeses: ganhoMensal > 0 ? Math.ceil(plano.implantacao / ganhoMensal) : null,
  };
}

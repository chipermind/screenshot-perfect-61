import { describe, expect, it } from "vitest";
import { PLANOS, ROI_PADRAO, calcularRoi } from "@/lib/roi";

describe("simulador de ROI", () => {
  it("plano Operação com perda de R$ 30.000/mês e redução de 35% bate com a proposta", () => {
    const operacao = PLANOS.find((p) => p.id === "operacao");
    expect(operacao).toBeDefined();
    if (!operacao) return;
    const r = calcularRoi(operacao, ROI_PADRAO.perdaMensal, ROI_PADRAO.reducao);
    expect(r.economiaAnual).toBe(126000);
    expect(r.investimentoAno1).toBe(78780);
    expect(r.beneficioLiquido).toBe(47220);
  });

  it("planos seguem os valores da proposta", () => {
    expect(PLANOS.map((p) => [p.cameras, p.implantacao, p.mensalidade])).toEqual([
      [8, 9900, 1990],
      [20, 24900, 4490],
      [40, 49900, 8900],
    ]);
  });
});

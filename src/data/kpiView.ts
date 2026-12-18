import { kpis } from "./index";
import { fmtNum } from "@/lib/format";

export interface KpiItem {
  label: string;
  value: string;
  hint: string;
  tone?: string;
}

/** Fonte única dos KPIs exibidos no HUB, em Ocorrências e em Relatórios (kpis.json). */
export const KPI_ITEMS: readonly KpiItem[] = [
  { label: "Câmeras online", value: kpis.cameras_online, hint: `Uptime 30 d: ${kpis.uptime_30d}`, tone: "var(--ok)" },
  { label: "Alertas 24 h", value: String(kpis.alertas_24h), hint: `${kpis.alertas_criticos_24h} críticos`, tone: "var(--sev-alta)" },
  { label: "Resposta média", value: kpis.tempo_medio_resposta, hint: `Investigação: ${kpis.tempo_investigacao_antes} → ${kpis.tempo_investigacao_agora}` },
  { label: "Perda evitada no mês", value: kpis.perda_evitada_mes, hint: `${kpis.divergencias_expedicao_mes} divergências validadas`, tone: "var(--brand-yellow)" },
  { label: "Acurácia dos alertas", value: kpis.acuracia_alertas_validados, hint: `Falsos positivos 30 d: ${kpis.falsos_positivos_30d}` },
  { label: "Volumes auditados hoje", value: fmtNum(kpis.volumes_auditados_hoje), hint: `${fmtNum(kpis.volumes_auditados_mes)} no mês` },
];

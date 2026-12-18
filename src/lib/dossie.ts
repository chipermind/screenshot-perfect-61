// Dossiê de ocorrência em PDF, gerado no navegador. Conteúdo simulado; o hash é fictício e vem rotulado assim.
import { cameras, skuDe, tipoLabel, zonaNome, STATUS_LABEL, type Evento } from "@/data";
import { getConfig } from "@/config/formaggio";
import type { AuditItem } from "@/sim/engine";
import { grabFrame } from "./frames";
import { fmtBRL, fmtDateTime } from "./format";
import { THEME } from "./theme";

function hashFicticio(seed: string): string {
  let h = 2166136261;
  let out = "";
  for (let i = 0; out.length < 64; i += 1) {
    h ^= seed.charCodeAt(i % seed.length) + i;
    h = Math.imul(h, 16777619) >>> 0;
    out += h.toString(16).padStart(8, "0");
  }
  return out.slice(0, 64);
}

async function logoData(url: string): Promise<string | null> {
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(typeof r.result === "string" ? r.result : null);
      r.onerror = () => resolve(null);
      r.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function exportarDossie(oc: Evento, trilha: AuditItem[]): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const cfg = getConfig();
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210;
  const M = 16;

  // Capa
  doc.setFillColor(THEME.navy);
  doc.rect(0, 0, W, 297, "F");
  const logo = await logoData(cfg.cliente.logo);
  if (logo) {
    doc.setFillColor("#ffffff");
    doc.roundedRect(M, 24, 34, 34, 3, 3, "F");
    doc.addImage(logo, "PNG", M + 1, 25, 32, 32);
  }
  doc.setTextColor("#ffffff");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("SITECOM", W - M - 46, 44);
  doc.setTextColor(THEME.yellow);
  doc.text("AI", W - M - 10, 44);
  doc.setTextColor(THEME.yellow);
  doc.setFontSize(11);
  doc.text("DOSSIÊ DE OCORRÊNCIA · AntiF", M, 110);
  doc.setTextColor("#ffffff");
  doc.setFontSize(34);
  doc.text(oc.id, M, 128);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.text(doc.splitTextToSize(oc.titulo, W - 2 * M) as string[], M, 142);
  doc.setFontSize(10);
  doc.setTextColor(THEME.muted);
  doc.text(
    [
      `${cfg.cliente.nome} · ${cfg.cliente.unidade}`,
      `Data do evento: ${fmtDateTime(Date.parse(oc.timestamp))}`,
      `Câmera: ${oc.camera} · ${zonaNome(oc.zona)}`,
      `Severidade: ${oc.severidade} · Status: ${STATUS_LABEL[oc.status]}`,
    ],
    M,
    170,
    { lineHeightFactor: 1.6 },
  );
  doc.setFontSize(8.5);
  doc.text("Documento de demonstração. Cenário simulado: não representa evento real. A IA apoia a decisão; toda ocorrência exige validação humana.", M, 280, { maxWidth: W - 2 * M });

  // Conteúdo
  doc.addPage();
  let y = 20;
  const titulo = (t: string): void => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(THEME.navy);
    doc.text(t, M, y);
    doc.setDrawColor(THEME.red);
    doc.setLineWidth(0.6);
    doc.line(M, y + 1.5, M + 22, y + 1.5);
    y += 8;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor("#222222");
  };
  const linha = (t: string): void => {
    const partes = doc.splitTextToSize(t, W - 2 * M) as string[];
    if (y + partes.length * 4.8 > 285) {
      doc.addPage();
      y = 20;
    }
    doc.text(partes, M, y);
    y += partes.length * 4.8;
  };

  titulo("1. Evidências");
  const cam = cameras.find((c) => c.id === oc.camera);
  if (cam) {
    const n = Math.min(3, oc.evidencias.keyframes);
    for (let i = 0; i < n; i += 1) {
      const frame = await grabFrame(cam.video, 2 + i * 3);
      if (frame) doc.addImage(frame, "JPEG", M + i * 60, y, 57, 32);
    }
    y += 37;
  }
  linha(`Clipe de ${oc.evidencias.clip_s} s e ${oc.evidencias.keyframes} keyframes · tipo: ${tipoLabel(oc.tipo)} · confiança ${(oc.confianca * 100).toFixed(0)}% · ${oc.colaborador ?? "sem crachá associado"}.`);
  linha("Imagens ilustrativas de banco de vídeo, com rostos desfocados. Sem reconhecimento facial.");
  y += 4;

  if (oc.roteiro?.length) {
    titulo("2. Linha do tempo");
    oc.roteiro.forEach((r) => linha(`${r.t}  ${r.evento}`));
    y += 4;
  }
  if (oc.cruzamento_erp) {
    const c = oc.cruzamento_erp;
    titulo("3. Cruzamento ERP/WMS");
    linha(`Pedido ${c.pedido} · NF ${c.nf} · ${skuDe(c.sku)?.descricao ?? c.sku} · ${c.cliente}`);
    linha(`Faturado: ${c.faturado}   |   Lido no WMS: ${c.separado_wms}   |   Contado pela IA: ${c.contado_ia_doca}`);
    doc.setTextColor(THEME.red);
    doc.setFont("helvetica", "bold");
    linha(`Divergência: +${c.divergencia} volumes · ${fmtBRL(c.valor_divergente)}`);
    doc.setFont("helvetica", "normal");
    doc.setTextColor("#222222");
    y += 4;
  }
  titulo("4. Trilha de auditoria");
  const itens: AuditItem[] = [
    { quando: Date.parse(oc.timestamp), quem: "AntiF Core", acao: "Ocorrência criada automaticamente a partir da regra de vídeo" },
    ...trilha,
  ];
  itens.forEach((a) => linha(`${fmtDateTime(a.quando)} · ${a.quem} · ${a.acao}`));
  y += 4;
  doc.setFont("courier", "normal");
  doc.setFontSize(8);
  linha(`SHA-256 (fictício, demonstração): ${hashFicticio(oc.id + itens.length)}`);

  doc.save(`dossie-${oc.id}.pdf`);
}

// Planta ilustrativa dos Galpões 6 e 7 (viewBox 1200×760), espelho de brand/planta-cd-formaggio.svg.
export const PLANTA_W = 1200;
export const PLANTA_H = 760;

export type ZonaTipo = "galpao" | "normal" | "restrita" | "fria" | "externa";

export interface ZonaPlanta {
  id: string;
  zona: string | null;
  titulo: string;
  sub?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tipo: ZonaTipo;
  altura: number;
}

export const ZONAS_PLANTA: ZonaPlanta[] = [
  { id: "port", zona: "PORT", titulo: "PORTARIA / GUARITA", sub: "Veículos e pedestres", x: 40, y: 60, w: 200, h: 110, tipo: "normal", altura: 8 },
  { id: "patio", zona: "PATIO", titulo: "PÁTIO DE MANOBRAS", sub: "Fila de carretas", x: 40, y: 185, w: 200, h: 535, tipo: "externa", altura: 0 },
  { id: "g6", zona: null, titulo: "GALPÃO 6", x: 270, y: 60, w: 640, h: 320, tipo: "galpao", altura: 5 },
  { id: "rec", zona: "REC", titulo: "RECEBIMENTO", sub: "Docas D1–D3", x: 290, y: 95, w: 190, h: 130, tipo: "normal", altura: 9 },
  { id: "seco", zona: "SECO", titulo: "ARMAZÉM SECO", sub: "Porta-paletes A–F", x: 500, y: 95, w: 230, h: 265, tipo: "normal", altura: 9 },
  { id: "frio", zona: "FRIO", titulo: "CÂMARA FRIA", sub: "0 a 4 °C", x: 745, y: 95, w: 150, h: 125, tipo: "fria", altura: 14 },
  { id: "cong", zona: "CONG", titulo: "CONGELADOS", sub: "−18 °C", x: 745, y: 232, w: 150, h: 128, tipo: "fria", altura: 14 },
  { id: "alto", zona: "SECO", titulo: "ALTO VALOR", sub: "Gaiola · área restrita", x: 290, y: 240, w: 190, h: 120, tipo: "restrita", altura: 12 },
  { id: "g7", zona: null, titulo: "GALPÃO 7", x: 270, y: 400, w: 640, h: 320, tipo: "galpao", altura: 5 },
  { id: "exp", zona: "EXP", titulo: "EXPEDIÇÃO", sub: "Docas D4–D8", x: 290, y: 435, w: 190, h: 265, tipo: "restrita", altura: 9 },
  { id: "pick", zona: "PICK", titulo: "SEPARAÇÃO / PICKING", sub: "Linhas 1 e 2", x: 500, y: 435, w: 230, h: 150, tipo: "normal", altura: 9 },
  { id: "conf", zona: "CONF", titulo: "CONFERÊNCIA DE SAÍDA", x: 500, y: 600, w: 230, h: 100, tipo: "restrita", altura: 9 },
  { id: "avar", zona: "AVAR", titulo: "AVARIAS / DEVOLUÇÃO", sub: "Área restrita", x: 745, y: 435, w: 150, h: 265, tipo: "normal", altura: 9 },
  { id: "vest", zona: "VEST", titulo: "CORREDOR COLABORADORES", sub: "Vestiário · saída", x: 930, y: 60, w: 230, h: 200, tipo: "normal", altura: 8 },
  { id: "ti", zona: "TI", titulo: "SALA TÉCNICA", sub: "NVR · Edge · CORE-01", x: 930, y: 275, w: 230, h: 140, tipo: "normal", altura: 8 },
  { id: "esc", zona: null, titulo: "ESCRITÓRIO / HUB", sub: "Central de monitoramento", x: 930, y: 430, w: 230, h: 290, tipo: "normal", altura: 8 },
];

export const PRATELEIRAS: { x: number; y: number; w: number; h: number }[] = [
  ...[515, 550, 585, 620, 655, 690].map((x) => ({ x, y: 140, w: 18, h: 205 })),
  { x: 515, y: 485, w: 200, h: 16 },
  { x: 515, y: 530, w: 200, h: 16 },
];

export const VAGAS_PATIO: { x: number; y: number }[] = [300, 380, 460, 540, 620].map((y) => ({ x: 70, y }));

/** y do centro de cada doca na parede oeste dos galpões. */
export const DOCA_Y: Record<string, number> = {
  D1: 124, D2: 164, D3: 204, D4: 464, D5: 514, D6: 564, D7: 614, D8: 664,
};

export type EntidadeTipo = "empilhadeira" | "pessoa" | "veiculo";

export interface Trilha {
  id: string;
  tipo: EntidadeTipo;
  pontos: [number, number][];
  /** segundos para percorrer a trilha (ida). */
  periodo: number;
  fase: number;
}

// Rotas extras de rotina (simuladas) para o gêmeo ficar vivo durante o dia.
export const TRILHAS_EXTRA: Trilha[] = [
  { id: "pessoa_picking", tipo: "pessoa", pontos: [[520, 515], [700, 515], [700, 560], [520, 560]], periodo: 34, fase: 0.2 },
  { id: "pessoa_receb", tipo: "pessoa", pontos: [[310, 130], [450, 130], [450, 200], [330, 200]], periodo: 28, fase: 0.6 },
  { id: "pessoa_conf", tipo: "pessoa", pontos: [[520, 640], [700, 640], [700, 680], [540, 680]], periodo: 30, fase: 0.4 },
  { id: "carreta_patio", tipo: "veiculo", pontos: [[140, 110], [140, 660], [232, 664]], periodo: 46, fase: 0.1 },
];

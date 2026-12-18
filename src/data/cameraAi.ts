// Regras de vídeo por câmera (linha virtual e zona restrita), em coordenadas normalizadas 0..1.
export interface LinhaVirtual {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  rotulo: string;
  base: number;
  /** segundos entre incrementos do contador simulado. */
  periodo: number;
}
export interface RegrasCamera {
  linha?: LinhaVirtual;
  zona?: { pontos: [number, number][]; rotulo: string };
}

export const REGRAS: Record<string, RegrasCamera> = {
  "CAM-01": { linha: { x1: 0.08, y1: 0.72, x2: 0.92, y2: 0.72, rotulo: "Veículos (LPR)", base: 38, periodo: 41 } },
  "CAM-02": { linha: { x1: 0.2, y1: 0.8, x2: 0.8, y2: 0.8, rotulo: "Pessoas na catraca", base: 79, periodo: 23 } },
  "CAM-05": { linha: { x1: 0.1, y1: 0.78, x2: 0.9, y2: 0.78, rotulo: "Volumes recebidos", base: 212, periodo: 9 } },
  "CAM-07": { linha: { x1: 0.12, y1: 0.76, x2: 0.88, y2: 0.76, rotulo: "Volumes cruzados", base: 126, periodo: 13 } },
  "CAM-08": { linha: { x1: 0.1, y1: 0.74, x2: 0.9, y2: 0.74, rotulo: "Volumes cruzados", base: 47, periodo: 8 } },
  "CAM-09": { linha: { x1: 0.14, y1: 0.78, x2: 0.86, y2: 0.78, rotulo: "Volumes cruzados", base: 105, periodo: 11 } },
  "CAM-17": { linha: { x1: 0.1, y1: 0.8, x2: 0.9, y2: 0.8, rotulo: "Volumes conferidos", base: 318, periodo: 7 } },
  "CAM-11": { zona: { pontos: [[0.05, 0.3], [0.42, 0.22], [0.48, 0.92], [0.04, 0.95]], rotulo: "Zona restrita · alto valor" } },
  "CAM-18": { zona: { pontos: [[0.55, 0.35], [0.96, 0.4], [0.96, 0.95], [0.5, 0.92]], rotulo: "Zona restrita · avarias" } },
  "CAM-12": { zona: { pontos: [[0.3, 0.12], [0.7, 0.12], [0.74, 0.9], [0.26, 0.9]], rotulo: "Porta · câmara fria" } },
  "CAM-14": { zona: { pontos: [[0.3, 0.12], [0.7, 0.12], [0.74, 0.9], [0.26, 0.9]], rotulo: "Porta · congelados" } },
};

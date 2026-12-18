// MODO DE DADOS: mock. Tudo aqui é simulado para a demonstração (kit Sitecom AI × Formaggio).
// Nenhum registro representa evento real do cliente. KPIs: kpis.json é a fonte única dos números.
import camerasRaw from "./raw/cameras.json";
import zonasRaw from "./raw/zonas.json";
import posRaw from "./raw/planta_posicoes_cameras.json";
import eventosRaw from "./raw/eventos.json";
import expedicaoRaw from "./raw/expedicao_hoje.json";
import skusRaw from "./raw/skus.json";
import kpisRaw from "./raw/kpis.json";
import replayRaw from "./raw/replay_noite.json";
import notifRaw from "./raw/notificacoes_celular.json";
import coreRaw from "./raw/core.json";
import chatRaw from "./raw/chat_respostas.json";
import noticiasRaw from "./raw/noticias.json";
import mediaRaw from "./raw/media.json";

export type Severidade = "crítica" | "alta" | "média" | "baixa";
export type StatusOc = "novo" | "em_analise" | "confirmado" | "descartado";
export type CameraStatus = "online" | "degradada";

export interface Camera {
  id: string;
  nome: string;
  zona: string;
  modelo: string;
  resolucao: string;
  fps: number;
  latencia_ms: number;
  status: CameraStatus;
  video: string;
  analiticos: string[];
  ip: string;
  nvr: string;
  gravacao_dias: number;
  privacidade_rostos: string;
  /** URL direta (blob) para câmeras adicionadas na sessão, como a CAM-21. */
  src?: string;
}

export interface Zona {
  id: string;
  nome: string;
  risco: "alto" | "médio" | "baixo";
}

export interface CruzamentoErp {
  pedido: string;
  nf: string;
  cliente: string;
  sku: string;
  faturado: number;
  separado_wms: number;
  contado_ia_doca: number;
  divergencia: number;
  valor_divergente: number;
}

export interface Telemetria {
  hora: string;
  temp_c: number;
  porta: "aberta" | "fechada";
}

export interface Evento {
  id: string;
  tipo: string;
  titulo: string;
  severidade: Severidade;
  camera: string;
  zona: string;
  timestamp: string;
  confianca: number;
  objetos: string[];
  sku_relacionado: string | null;
  quantidade_estimada: number | null;
  valor_estimado: number;
  colaborador: string | null;
  status: StatusOc;
  validado_por: string | null;
  evidencias: { clip_s: number; keyframes: number };
  roteiro?: { t: string; evento: string }[];
  cruzamento_erp?: CruzamentoErp;
  telemetria?: Telemetria[];
  estoque_em_risco?: { descricao: string; valor: string };
  mensagem_comercial?: string;
}

export interface Carga {
  carga: string;
  doca: string;
  placa: string;
  rota: string;
  janela: string;
  pedidos: number;
  volumes_pedido: number;
  volumes_lidos_wms: number;
  volumes_contados_ia: number;
  status: string;
  temperatura_bau_c: number | null;
}

export interface Sku {
  sku: string;
  descricao: string;
  zona: string;
  valor_unit: number;
  alto_valor: boolean;
  categoria: string;
}

export interface Marco {
  hora: string;
  camera: string;
  tipo: string;
  descricao: string;
}

export interface PhoneNotif {
  hora: string;
  titulo: string;
  texto: string;
  botoes: string[];
  camera?: string;
  ocorrencia?: string;
}

export const cameras = camerasRaw as Camera[];
export const zonas = zonasRaw as Zona[];
export const posicoes = posRaw as Record<string, { x: number; y: number; angulo_graus: number }>;
export const eventos = eventosRaw as unknown as Evento[];
export const expedicao = expedicaoRaw as Carga[];
export const skus = skusRaw as Sku[];
export const kpis = kpisRaw;
export const replay = replayRaw as unknown as {
  inicio: string;
  fim: string;
  duracao_replay_s: number;
  marcos: Marco[];
  trilhas_gemeo_digital: Record<string, [number, number][]>;
  resumo: string;
};
export const notificacoes = notifRaw as PhoneNotif[];
export const core = coreRaw;
export const chatRespostas = chatRaw as { pergunta: string; resposta: string }[];
export const noticias = noticiasRaw as {
  manchetes: { fonte: string; data: string; titulo: string; url: string }[];
  estatisticas: { valor: string; rotulo: string; fonte: string; url: string }[];
};

const zonaById = new Map(zonas.map((z) => [z.id, z]));
export const zonaNome = (id: string): string => zonaById.get(id)?.nome ?? id;
const skuById = new Map(skus.map((s) => [s.sku, s]));
export const skuDe = (id: string | null): Sku | undefined => (id ? skuById.get(id) : undefined);

// Vídeos: cópias locais (mesma origem) dos clipes Mixkit do kit, o que libera a IA real em todos os tiles.
const pointers = import.meta.glob<{ url: string }>("../assets/media/*.asset.json", {
  eager: true,
  import: "default",
});
const localMedia: Record<string, string> = {};
for (const [path, pointer] of Object.entries(pointers)) {
  const key = path.split("/").pop()?.replace(".mp4.asset.json", "");
  if (key) localMedia[key] = pointer.url;
}
const remoteMedia = (mediaRaw as { videos: Record<string, { url: string; pagina: string }> }).videos;
export const mediaLicenca = (mediaRaw as { licenca: string }).licenca;

export function mediaUrl(key: string): string | null {
  return localMedia[key] ?? remoteMedia[key]?.url ?? null;
}

export const TIPO_LABEL: Record<string, string> = {
  VOLUME_SEM_LEITURA: "Volume sem leitura",
  DIVERGENCIA_CONTAGEM: "Divergência de contagem",
  MOVIMENTO_FORA_ROTA: "Movimento fora da rota",
  PORTA_CAMARA_ABERTA: "Porta de câmara aberta",
  PERMANENCIA_ANOMALA: "Permanência anômala",
  ACESSO_FORA_TURNO: "Acesso fora do turno",
  VEICULO_PARADO: "Veículo parado",
  RETIRADA_AREA_RESTRITA: "Retirada em área restrita",
  VOLUME_SAIDA_PEDESTRE: "Volume na saída de pedestres",
  OBSTRUCAO_CAMERA: "Obstrução de câmera",
  LPR: "Leitura de placa",
  CONTAGEM: "Contagem",
  INTRUSAO: "Intrusão",
  TESTE: "Alerta de teste",
};
export const tipoLabel = (t: string): string => TIPO_LABEL[t] ?? t;

export const STATUS_LABEL: Record<StatusOc, string> = {
  novo: "Novo",
  em_analise: "Em análise",
  confirmado: "Confirmado",
  descartado: "Descartado",
};

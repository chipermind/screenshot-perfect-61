// FONTE ÚNICA de tudo que é específico da Formaggio (espelho de formaggio_config.json).
// Depois da visita técnica, troque aqui (ou em Configurações › Personalizar) e a demo inteira se atualiza.
import { useSyncExternalStore } from "react";
import raw from "@/data/raw/formaggio_config.json";
import perfilRaw from "@/data/raw/formaggio_perfil.json";
import logo from "@/assets/brand/formaggio-logo.png.asset.json";

export interface Turno {
  id: string;
  nome: string;
  inicio: string;
  fim: string;
}

export interface ClienteConfig {
  cliente: { nome: string; nomeCurto: string; unidade: string; logo: string };
  usuario: { saudacao: string; perfil: string; iniciais: string };
  turnos: Turno[];
  docas: { recebimento: string[]; expedicao: string[] };
  rotas: string[];
  plano: string;
  /** Nomes de câmera sobrescritos na sessão (Personalizar). */
  nomesCameras: Record<string, string>;
  /** Fotos reais por câmera enviadas na sessão (blob URL). */
  fotosCameras: Record<string, string>;
}

const inicial: ClienteConfig = {
  cliente: { nome: raw.cliente.nome, nomeCurto: "Formaggio", unidade: raw.cliente.unidade, logo: logo.url },
  usuario: {
    saudacao: raw.usuario_demo.saudacao,
    perfil: raw.usuario_demo.perfil,
    iniciais: raw.usuario_demo.iniciais,
  },
  turnos: raw.turnos,
  docas: raw.docas,
  rotas: raw.frota_rotas,
  plano: raw.plano_contratado_demo,
  nomesCameras: {},
  fotosCameras: {},
};

// Só textos públicos. CNPJ e sócios não entram na demo.
export const perfil = {
  fundacao: perfilRaw.fundacao,
  endereco: perfilRaw.endereco_cd,
  categorias: perfilRaw.categorias,
  publico: perfilRaw.publico,
};

let atual = inicial;
const ouvintes = new Set<() => void>();

export function getConfig(): ClienteConfig {
  return atual;
}
export function updateConfig(patch: Partial<ClienteConfig>): void {
  atual = { ...atual, ...patch };
  ouvintes.forEach((l) => l());
}
export function resetConfig(): void {
  atual = inicial;
  ouvintes.forEach((l) => l());
}
function subscribe(l: () => void): () => void {
  ouvintes.add(l);
  return () => ouvintes.delete(l);
}
export function useConfig(): ClienteConfig {
  return useSyncExternalStore(subscribe, getConfig, getConfig);
}

function minutos(hhmm: string): number {
  const [h, m] = hhmm.split(":");
  return Number(h ?? 0) * 60 + Number(m ?? 0);
}

/** Turno vigente para um horário (minutos desde 00:00), tratando turno que cruza a meia-noite. */
export function turnoEm(turnos: Turno[], minutosDoDia: number): Turno | undefined {
  return turnos.find((t) => {
    const ini = minutos(t.inicio);
    const fim = minutos(t.fim);
    return ini < fim
      ? minutosDoDia >= ini && minutosDoDia < fim
      : minutosDoDia >= ini || minutosDoDia < fim;
  });
}

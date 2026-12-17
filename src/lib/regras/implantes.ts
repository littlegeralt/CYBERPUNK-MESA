export const CATEGORIAS_IMPLANTE = [
  ["cyberware_interno", "Cyberware interno"],
  ["cyberware_externo", "Cyberware externo"],
  ["ciberoptico", "Ciberóptico"],
  ["ciberaudio", "Ciberáudio"],
  ["ciberbraco", "Ciberbraço"],
  ["ciberperna", "Ciberperna"],
  ["equipamento_neural", "Equipamento neural"],
  ["cibermoda", "Cibermoda"],
  ["borgware", "Borgware"],
] as const;

// Número fixo ("2") ou dados ("1d6", "3d6"). Mesma regra do check no banco.
export const FORMATO_HUMANIDADE = /^[0-9]+(d[0-9]+)?$/;

export type Catalogo = {
  id: string;
  nome: string;
  categoria: string;
  descricao: string | null;
  custo_eb: number;
  custo_humanidade: string;
};

export type Oferta = {
  id: string;
  character_id: string;
  catalogo_id: string;
  preco_eb: number;
  status: "liberado" | "comprado" | "cancelado";
};

export type Instalado = {
  id: string;
  character_id: string;
  nome: string;
  categoria: string;
  eb_pago: number;
  hum_perdida: number;
  detalhe_humanidade: string | null;
};

export type Personagem = {
  id: string;
  owner_id: string;
  nome: string;
  eb: number;
  humanidade: number;
  humanidade_max: number;
};

export function rotuloCategoria(valor: string): string {
  return CATEGORIAS_IMPLANTE.find(([v]) => v === valor)?.[1] ?? valor;
}

export function rotuloStatus(status: Oferta["status"]): string {
  if (status === "liberado") return "Liberado";
  if (status === "comprado") return "Comprado";
  return "Cancelado";
}

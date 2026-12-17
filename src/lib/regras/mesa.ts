// Converte o resultado de resumo_mesa para o formato da tela.
export type FichaResumo = {
  character_id: string;
  owner_id: string;
  jogador: string;
  nome: string;
  papel: string | null;
  pv_atual: number;
  pv_max: number;
  gravemente: boolean;
  humanidade: number;
  humanidade_max: number;
  eb: number;
  atualizado_em: string;
};

// Campos que o Mestre pode ajustar em um toque, com rótulo e passo.
export const AJUSTES = [
  { campo: "pv_atual", rotulo: "Pontos de vida", passo: 1 },
  { campo: "humanidade", rotulo: "Humanidade", passo: 1 },
  { campo: "eb", rotulo: "eb$", passo: 50 },
] as const;

export type CampoAjuste = (typeof AJUSTES)[number]["campo"];

// Retorna a faixa de cor para a barra de PV: verde, amarelo ou vermelho.
export function faixaPV(atual: number, max: number): "ok" | "alerta" | "critico" {
  if (max <= 0) return "ok";
  const pct = atual / max;
  if (atual <= 0 || pct <= 0.5) return "critico";
  if (pct <= 0.75) return "alerta";
  return "ok";
}

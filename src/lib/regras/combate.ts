export const FORMULA_DANO = /^[0-9]{1,2}d[0-9]{1,3}$/;

export const REGIOES = [
  ["corpo", "Corpo"],
  ["cabeca", "Cabeça"],
] as const;

export type Regiao = (typeof REGIOES)[number][0];

export function formulaValida(f: string): boolean {
  return FORMULA_DANO.test(f.trim());
}

export type EstadoFerimento = "ok" | "grave" | "mortal";

// Mesmas regras do banco: mortal com PV até zero; grave com PV até metade (arredondando para cima)
export function estadoFerimento(pv: number, max: number): EstadoFerimento {
  if (pv <= 0) return "mortal";
  if (pv * 2 <= max) return "grave";
  return "ok";
}

export function rotuloEstado(e: EstadoFerimento): string {
  if (e === "mortal") return "Mortalmente ferido";
  if (e === "grave") return "Gravemente ferido";
  return "Ferido";
}

// Traduz erros conhecidos do banco para mensagens da tela
export function traduzirErro(msg: string): string {
  if (msg.includes("armors_uma_equipada_por_regiao")) {
    return "Já existe uma armadura equipada nesta região. Desequipe a outra primeiro.";
  }
  return msg;
}

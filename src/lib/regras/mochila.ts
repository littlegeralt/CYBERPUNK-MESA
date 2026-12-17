export type ItemMochila = {
  id: string;
  character_id: string;
  nome: string;
  quantidade: number;
  observacao: string | null;
};

export function nomeItemValido(texto: string): boolean {
  const t = texto.trim();
  return t.length >= 1 && t.length <= 80;
}

// Quantidade inteira não negativa. Devolve null se inválida.
export function quantidadeValida(texto: string): number | null {
  const t = texto.trim();
  if (!/^\d{1,6}$/.test(t)) return null;
  return Number(t);
}

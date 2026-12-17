export type Participante = {
  id: string;
  character_id: string | null;
  nome: string;
  npc: boolean;
  iniciativa: number;
  agiu: boolean;
  created_at: string;
};

// Maior iniciativa primeiro. Em empate, quem entrou antes na cena vem primeiro.
export function ordenarTurnos(lista: Participante[]): Participante[] {
  return [...lista].sort(
    (a, b) =>
      b.iniciativa - a.iniciativa ||
      a.created_at.localeCompare(b.created_at) ||
      a.id.localeCompare(b.id)
  );
}

// Vez atual: o primeiro da ordem que ainda não agiu nesta rodada.
export function vezAtual(lista: Participante[]): Participante | null {
  return ordenarTurnos(lista).find((p) => !p.agiu) ?? null;
}

// Aceita inteiro de -999 a 999. Devolve null se inválido.
export function iniciativaValida(texto: string): number | null {
  const t = texto.trim();
  if (!/^-?\d{1,3}$/.test(t)) return null;
  return Number(t);
}

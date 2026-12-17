export const STATS = ["INT", "REF", "DES", "TEC", "COOL", "FVO", "SOR", "MOV", "TCO", "EMP"] as const;

// Nomes completos dos atributos em português (Cyberpunk RED)
export const NOME_ATRIBUTO: Record<string, string> = {
  INT: "Inteligência",
  REF: "Reflexos",
  DES: "Destreza",
  TEC: "Habilidade Técnica",
  COOL: "Frieza",
  FVO: "Força de Vontade",
  SOR: "Sorte",
  MOV: "Movimento",
  TCO: "Corpo",
  EMP: "Empatia",
};

// Gravemente ferido: PV atual igual ou abaixo da metade do DE
export function gravementeFerido(atual: number, max: number): boolean {
  return max > 0 && atual <= max / 2;
}

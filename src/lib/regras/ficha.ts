export const STATS = ["INT", "REF", "DES", "TEC", "COOL", "FVO", "SOR", "MOV", "TCO", "EMP"] as const;

// Gravemente ferido: PV atual igual ou abaixo da metade do DE
export function gravementeFerido(atual: number, max: number): boolean {
  return max > 0 && atual <= max / 2;
}

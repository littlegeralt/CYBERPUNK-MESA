import { faixaPV } from "@/lib/regras/mesa";

type Props = {
  rotulo: string;
  atual: number;
  max: number;
  // "auto" usa as mesmas faixas do painel do Mestre (ok, alerta, crítico)
  tom?: "ok" | "alerta" | "critico" | "auto";
};

// Medidor segmentado só de apresentação: não lê nem grava dados.
export function Medidor({ rotulo, atual, max, tom = "ok" }: Props) {
  const a = Number.isFinite(atual) ? atual : 0;
  const m = Number.isFinite(max) ? max : 0;
  const pct = m > 0 ? Math.max(0, Math.min(100, (a / m) * 100)) : 0;
  const faixa = tom === "auto" ? faixaPV(a, m) : tom;

  return (
    <div
      className={`medidor ${faixa}`}
      role="meter"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={m}
      aria-valuenow={a}
    >
      <div className="medidor-topo">
        <span>{rotulo}</span>
        <b>
          {a}/{m}
        </b>
      </div>
      <div className="barra" aria-hidden="true">
        <i style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

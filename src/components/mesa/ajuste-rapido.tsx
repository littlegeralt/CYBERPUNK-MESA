"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AJUSTES, type CampoAjuste } from "@/lib/regras/mesa";

type Props = {
  characterId: string;
  valores: Record<CampoAjuste, number>;
  onAplicado: (campo: CampoAjuste, novo: number) => void;
};

export function AjusteRapido({ characterId, valores, onAplicado }: Props) {
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  async function ajustar(campo: CampoAjuste, passo: number, sinal: 1 | -1) {
    const chave = `${campo}:${sinal}`;
    setErro(null);
    setOcupado(chave);

    const novo = Math.max(0, valores[campo] + sinal * passo);
    const supabase = createClient();
    const { error } = await supabase.rpc("ajustar_ficha", {
      p_character_id: characterId,
      p_campo: campo,
      p_valor: String(novo),
    });

    setOcupado(null);
    if (error) {
      setErro(error.message);
      return;
    }
    onAplicado(campo, novo);
  }

  async function alternarGrave(marcar: boolean) {
    setErro(null);
    setOcupado("grave");
    const supabase = createClient();
    const { error } = await supabase.rpc("ajustar_ficha", {
      p_character_id: characterId,
      p_campo: "vitais_gravemente_ferido",
      p_valor: String(marcar),
    });
    setOcupado(null);
    if (error) setErro(error.message);
  }

  return (
    <div className="ajuste">
      {erro && <div className="erro" role="alert">{erro}</div>}

      {AJUSTES.map((a) => (
        <div className="ajuste-linha" key={a.campo}>
          <span className="ajuste-rotulo">{a.rotulo}</span>
          <div className="ajuste-controles">
            <button
              className="btn-ajuste menos"
              type="button"
              aria-label={`Diminuir ${a.rotulo}`}
              disabled={ocupado !== null}
              onClick={() => ajustar(a.campo, a.passo, -1)}
            >
              −{a.passo}
            </button>
            <output className="ajuste-valor">{valores[a.campo]}</output>
            <button
              className="btn-ajuste mais"
              type="button"
              aria-label={`Aumentar ${a.rotulo}`}
              disabled={ocupado !== null}
              onClick={() => ajustar(a.campo, a.passo, 1)}
            >
              +{a.passo}
            </button>
          </div>
        </div>
      ))}

      <div className="ajuste-linha">
        <span className="ajuste-rotulo">Gravemente ferido</span>
        <div className="ajuste-controles">
          <button className="btn-ajuste" type="button" disabled={ocupado !== null} onClick={() => alternarGrave(true)}>
            Marcar
          </button>
          <button className="btn-ajuste" type="button" disabled={ocupado !== null} onClick={() => alternarGrave(false)}>
            Limpar
          </button>
        </div>
      </div>
    </div>
  );
}

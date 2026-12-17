"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Rolagem = {
  id: string;
  character_id: string;
  autor_id: string;
  origem: string;
  atributo: string;
  total: number;
  dado_base: number;
  explosoes: number[];
  falhas: number[];
  penalidade: number;
  falha_critica: boolean;
  created_at: string;
};

type Props = {
  iniciais: Rolagem[];
  nomes: Record<string, string>; // character_id -> nome do jogador
};

export function LogMesa({ iniciais, nomes }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [itens, setItens] = useState<Rolagem[]>(iniciais);

  useEffect(() => {
    const canal = supabase
      .channel("log-mesa")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "rolagens" },
        (payload) => {
          const nova = payload.new as Rolagem;
          setItens((prev) => [nova, ...prev.filter((r) => r.id !== nova.id)].slice(0, 50));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [supabase]);

  if (itens.length === 0) {
    return <p className="note">Nenhuma rolagem ainda nesta mesa.</p>;
  }

  return (
    <ol className="log">
      {itens.map((r) => (
        <li key={r.id} className={`log-item${r.falha_critica ? " falha" : ""}`}>
          <div className="log-topo">
            <strong>{nomes[r.character_id] ?? "Personagem"}</strong>
            <span className="log-hora">
              {new Date(r.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            </span>
          </div>
          <div>
            {r.origem} ({r.atributo}) = <span className="log-total">{r.total}</span>
          </div>
          <div className="tag">
            d10: {r.dado_base}
            {r.explosoes?.length ? ` · explosões: ${r.explosoes.join(", ")}` : ""}
            {r.falhas?.length ? ` · falha: -${r.falhas.join(", -")}` : ""}
            {r.penalidade ? ` · penalidade -${r.penalidade}` : ""}
            {r.falha_critica ? " · FALHA CRÍTICA" : ""}
          </div>
        </li>
      ))}
    </ol>
  );
}

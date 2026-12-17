"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Rolagem = {
  id: string;
  character_id: string;
  autor_id?: string;
  origem?: string;
  atributo?: string;
  total?: number;
  dado_base?: number;
  explosoes?: number[];
  falhas?: number[];
  penalidade?: number;
  falha_critica?: boolean;
  created_at?: string;
};

type Props = {
  iniciais: Rolagem[];
  nomes: Record<string, string>;
};

function formatarHora(iso?: string) {
  if (!iso) return "--:--";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "--:--";
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function LogMesa({ iniciais, nomes }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [itens, setItens] = useState<Rolagem[]>(() =>
    (iniciais ?? []).filter((r) => Boolean(r && r.id))
  );

  useEffect(() => {
    setItens((iniciais ?? []).filter((r) => Boolean(r && r.id)));
  }, [iniciais]);

  useEffect(() => {
    const canal = supabase
      .channel("log-mesa")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "rolagens" },
        async (payload) => {
          const nova = payload.new as Partial<Rolagem> | undefined;
          if (!nova?.id) return;

          if (nova.origem !== undefined && nova.total !== undefined) {
            setItens((prev) =>
              [nova as Rolagem, ...prev.filter((r) => r.id !== nova.id)].slice(0, 50)
            );
            return;
          }

          const { data, error } = await supabase
            .from("rolagens")
            .select("*")
            .eq("id", nova.id)
            .single();

          if (error) {
            console.error("Erro ao buscar rolagem no LogMesa:", error.message);
            return;
          }

          if (data) {
            setItens((prev) =>
              [data as Rolagem, ...prev.filter((r) => r.id !== data.id)].slice(0, 50)
            );
          }
        }
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Status do canal Realtime log-mesa:", status);
        }
      });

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
            <span className="log-hora">{formatarHora(r.created_at)}</span>
          </div>
          <div>
            {(r.origem ?? "Rolagem")} ({r.atributo ?? "-"}) ={" "}
            <span className="log-total">{r.total ?? "-"}</span>
          </div>
          <div className="tag">
            d10: {r.dado_base ?? "-"}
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

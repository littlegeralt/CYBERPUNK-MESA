"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AjusteRapido } from "@/components/mesa/ajuste-rapido";
import { LogMesa } from "@/components/mesa/log-mesa";
import { Medidor } from "@/components/ui/medidor";
import { faixaPV, type FichaResumo, type CampoAjuste } from "@/lib/regras/mesa";

type Props = {
  fichasIniciais: FichaResumo[];
  rolagensIniciais: any[];
};

export function PainelMestre({ fichasIniciais, rolagensIniciais }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [fichas, setFichas] = useState<FichaResumo[]>(fichasIniciais);
  const [abertaId, setAbertaId] = useState<string | null>(null);

  const nomes = useMemo(
    () => Object.fromEntries(fichas.map((f) => [f.character_id, `${f.nome} (${f.jogador})`])),
    [fichas]
  );

  const recarregarResumo = useCallback(async () => {
    const { data, error } = await supabase.rpc("resumo_mesa");
    if (!error && Array.isArray(data)) {
      setFichas(data as FichaResumo[]);
    }
  }, [supabase]);

  useEffect(() => {
    const canal = supabase
      .channel("painel-mestre")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "characters" },
        () => {
          void recarregarResumo();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "characters" },
        (payload) => {
          const nova = payload.new as Record<string, any>;
          setFichas((prev) =>
            prev.map((f) =>
              f.character_id === nova.id
                ? {
                    ...f,
                    nome: nova.nome ?? f.nome,
                    papel: nova.papel ?? f.papel,
                    pv_atual: nova.pv_atual ?? f.pv_atual,
                    pv_max: nova.pv_max ?? f.pv_max,
                    gravemente: Boolean(nova.vitais_gravemente_ferido),
                    humanidade: nova.humanidade ?? f.humanidade,
                    humanidade_max: nova.humanidade_max ?? f.humanidade_max,
                    eb: nova.eb ?? f.eb,
                    atualizado_em: nova.updated_at ?? f.atualizado_em,
                  }
                : f
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [supabase, recarregarResumo]);

  function aplicar(characterId: string, campo: CampoAjuste, novo: number) {
    setFichas((prev) =>
      prev.map((f) => {
        if (f.character_id !== characterId) return f;
        if (campo === "pv_atual") return { ...f, pv_atual: novo };
        if (campo === "humanidade") return { ...f, humanidade: novo };
        return { ...f, eb: novo };
      })
    );
  }

  if (fichas.length === 0) {
    return (
      <section className="painel">
        <h2>Sem fichas</h2>
        <p className="note">Nenhum jogador criou a ficha ainda.</p>
      </section>
    );
  }

  return (
    <>
      <section className="painel">
        <h2>Jogadores</h2>
        <ul className="cartas">
          {fichas.map((f) => {
            const faixa = faixaPV(f.pv_atual, f.pv_max);
            const pct = f.pv_max > 0 ? Math.max(0, Math.min(100, (f.pv_atual / f.pv_max) * 100)) : 0;
            const aberta = abertaId === f.character_id;

            return (
              <li key={f.character_id} className={`carta ${faixa}${f.gravemente ? " grave" : ""}`}>
                <button
                  className="carta-topo"
                  type="button"
                  aria-expanded={aberta}
                  onClick={() => setAbertaId(aberta ? null : f.character_id)}
                >
                  <div>
                    <div className="carta-nome">{f.nome}</div>
                    <div className="tag">
                      {f.jogador}
                      {f.papel ? ` · ${f.papel}` : ""}
                    </div>
                  </div>
                  <div className="carta-pv">
                    {f.pv_atual}/{f.pv_max}
                  </div>
                </button>

                <div className="barra" aria-hidden="true">
                  <i style={{ width: `${pct}%` }} />
                </div>

                <div className="carta-resumo">
                  <span>
                    Hum {f.humanidade}/{f.humanidade_max}
                  </span>
                  <span>eb$ {f.eb}</span>
                {f.gravemente && <span className="grave-tag">Gravemente ferido</span>}
                </div>
                <Medidor rotulo="Humanidade" atual={f.humanidade} max={f.humanidade_max} tom="auto" />

                {aberta && (
                  <div className="carta-ajuste">
                    <AjusteRapido
                      characterId={f.character_id}
                      valores={{ pv_atual: f.pv_atual, humanidade: f.humanidade, eb: f.eb }}
                      onAplicado={(campo, novo) => aplicar(f.character_id, campo, novo)}
                    />
                    <a className="btn-link" href={`/ficha/${f.character_id}`}>
                      Abrir ficha completa
                    </a>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="painel">
        <h2>Log da mesa</h2>
        <LogMesa iniciais={rolagensIniciais} nomes={nomes} />
      </section>
    </>
  );
}

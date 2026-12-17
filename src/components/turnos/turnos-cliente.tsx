"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Medidor } from "@/components/ui/medidor";
import {
  iniciativaValida,
  ordenarTurnos,
  vezAtual,
  type Participante,
} from "@/lib/regras/cena";

type Pers = { id: string; nome: string };

type Props = {
  ehMestre: boolean;
  participantes: Participante[];
  personagens: Pers[];
  rodada: number;
};

type Resultado = { error: { message: string } | null };

export function TurnosCliente({ ehMestre, participantes, personagens, rodada }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [nomeNpc, setNomeNpc] = useState("");
  const [iniNpc, setIniNpc] = useState("");
  const [persId, setPersId] = useState(personagens[0]?.id ?? "");
  const [iniPers, setIniPers] = useState("");

  const ordem = useMemo(() => ordenarTurnos(participantes), [participantes]);
  const atual = useMemo(() => vezAtual(participantes), [participantes]);
  const naCena = useMemo(
    () =>
      new Set(
        participantes
          .map((p) => p.character_id)
          .filter((x): x is string => typeof x === "string")
      ),
    [participantes]
  );
  const disponiveis = personagens.filter((p) => !naCena.has(p.id));
  const temNpc = participantes.some((p) => p.npc);

  // Qualquer mudança na cena recarrega a ordem do servidor (vale para Mestre e players)
  useEffect(() => {
    const atualizar = () => router.refresh();
    const canal = supabase
      .channel("turnos-cena")
      .on("postgres_changes", { event: "*", schema: "public", table: "turnos_cena" }, atualizar)
      .on("postgres_changes", { event: "*", schema: "public", table: "cena_config" }, atualizar)
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, [supabase, router]);

  async function chamar(acao: () => PromiseLike<Resultado>): Promise<boolean> {
    setErro(null);
    setOcupado(true);
    const { error } = await acao();
    setOcupado(false);
    if (error) {
      setErro(error.message);
      return false;
    }
    router.refresh();
    return true;
  }

  async function adicionarNpc(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!nomeNpc.trim()) {
      setErro("Dê um nome ao NPC.");
      return;
    }
    const ini = iniciativaValida(iniNpc);
    if (ini === null) {
      setErro("Iniciativa: use um número inteiro, ex.: 12 ou -1.");
      return;
    }
    const ok = await chamar(() =>
      supabase.from("turnos_cena").insert({ nome: nomeNpc.trim(), npc: true, iniciativa: ini })
    );
    if (ok) {
      setNomeNpc("");
      setIniNpc("");
    }
  }

  async function adicionarPersonagem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const pers = personagens.find((p) => p.id === persId);
    if (!pers) {
      setErro("Escolha um personagem.");
      return;
    }
    const ini = iniciativaValida(iniPers);
    if (ini === null) {
      setErro("Iniciativa: use um número inteiro, ex.: 12 ou -1.");
      return;
    }
    const ok = await chamar(() =>
      supabase
        .from("turnos_cena")
        .insert({ character_id: pers.id, nome: pers.nome, npc: false, iniciativa: ini })
    );
    if (ok) setIniPers("");
  }

  const salvarIniciativa = (id: string, valor: number) =>
    chamar(() => supabase.from("turnos_cena").update({ iniciativa: valor }).eq("id", id));

  const remover = (id: string) =>
    chamar(() => supabase.from("turnos_cena").delete().eq("id", id));

  const concluirVez = () => chamar(() => supabase.rpc("concluir_vez_cena"));

  const resetar = () => {
    if (!window.confirm("Zerar quem já agiu e voltar para a rodada 1?")) return;
    return chamar(() => supabase.rpc("resetar_cena"));
  };

  const limparNpcs = () => {
    if (!window.confirm("Remover todos os NPCs da cena? Personagens continuam.")) return;
    return chamar(() => supabase.from("turnos_cena").delete().eq("npc", true));
  };

  return (
    <section className="painel">
      <div className="imp-topo">
        <h2>Turnos</h2>
        <span className="tag">Rodada {rodada}</span>
      </div>
      <Medidor
        rotulo="Já agiram nesta rodada"
        atual={participantes.filter((p) => p.agiu).length}
        max={participantes.length}
      />

      {erro && <div className="erro" role="alert">{erro}</div>}

      {ordem.length === 0 && <p className="note">Nenhum participante na cena ainda.</p>}

      <ol className="lista">
        {ordem.map((p) => (
          <Linha
            key={p.id}
            p={p}
            vez={atual?.id === p.id}
            ehMestre={ehMestre}
            ocupado={ocupado}
            onIniciativa={salvarIniciativa}
            onRemover={remover}
          />
        ))}
      </ol>

      {ehMestre && (
        <div className="grupo" style={{ marginTop: 16 }}>
          <button
            className="btn"
            type="button"
            disabled={ocupado || ordem.length === 0}
            onClick={concluirVez}
          >
            Concluir vez de {atual?.nome ?? "—"}
          </button>
          <div className="mochila-controles">
            <button className="btn btn-secundario" type="button" disabled={ocupado} onClick={resetar}>
              Resetar rodada
            </button>
            <button
              className="btn btn-perigo"
              type="button"
              disabled={ocupado || !temNpc}
              onClick={limparNpcs}
            >
              Limpar NPCs
            </button>
          </div>

          <h3 className="subtitulo">Adicionar NPC</h3>
          <form className="form" onSubmit={adicionarNpc}>
            <label className="rotulo" htmlFor="npc-nome">Nome</label>
            <input id="npc-nome" value={nomeNpc} onChange={(e) => setNomeNpc(e.target.value)} />
            <label className="rotulo" htmlFor="npc-ini">Valor da iniciativa (rolado na mesa)</label>
            <input
              id="npc-ini"
              inputMode="numeric"
              value={iniNpc}
              onChange={(e) => setIniNpc(e.target.value)}
            />
            <button className="btn" type="submit" disabled={ocupado}>Adicionar NPC</button>
          </form>

          {disponiveis.length > 0 && (
            <>
              <h3 className="subtitulo">Colocar personagem na cena</h3>
              <form className="form" onSubmit={adicionarPersonagem}>
                <label className="rotulo" htmlFor="pers-sel">Personagem</label>
                <select id="pers-sel" value={persId} onChange={(e) => setPersId(e.target.value)}>
                  {disponiveis.map((p) => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
                <label className="rotulo" htmlFor="pers-ini">Valor da iniciativa</label>
                <input
                  id="pers-ini"
                  inputMode="numeric"
                  value={iniPers}
                  onChange={(e) => setIniPers(e.target.value)}
                />
                <button className="btn btn-secundario" type="submit" disabled={ocupado}>
                  Adicionar personagem
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function Linha({
  p,
  vez,
  ehMestre,
  ocupado,
  onIniciativa,
  onRemover,
}: {
  p: Participante;
  vez: boolean;
  ehMestre: boolean;
  ocupado: boolean;
  onIniciativa: (id: string, valor: number) => Promise<boolean>;
  onRemover: (id: string) => Promise<boolean>;
}) {
  const [ini, setIni] = useState(String(p.iniciativa));
  useEffect(() => setIni(String(p.iniciativa)), [p.iniciativa]);

  const classe = p.agiu ? "imp agiu" : vez ? "imp vez" : "imp";
  const status = vez ? "Vez atual" : p.agiu ? "Já agiu" : "Aguardando";

  function salvar() {
    const v = iniciativaValida(ini);
    if (v === null) {
      setIni(String(p.iniciativa));
      return;
    }
    if (v !== p.iniciativa) onIniciativa(p.id, v);
  }

  return (
    <li className={classe}>
      <div className="imp-topo">
        <strong>{p.nome}</strong>
        <span className="tag">{p.npc ? "NPC" : "Personagem"}</span>
      </div>
      <div className="tag">{status}</div>

      {ehMestre ? (
        <div className="linha-ini">
          <label className="rotulo" htmlFor={`ini-${p.id}`}>Iniciativa</label>
          <input
            id={`ini-${p.id}`}
            inputMode="numeric"
            value={ini}
            disabled={ocupado}
            onChange={(e) => setIni(e.target.value)}
            onBlur={salvar}
          />
          <button
            className="btn btn-perigo"
            type="button"
            disabled={ocupado}
            onClick={() => onRemover(p.id)}
          >
            Remover
          </button>
        </div>
      ) : (
        <div className="valor-ini">Iniciativa {p.iniciativa}</div>
      )}
    </li>
  );
}

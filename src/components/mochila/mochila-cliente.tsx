"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  nomeItemValido,
  quantidadeValida,
  type ItemMochila,
} from "@/lib/regras/mochila";

type Pers = { id: string; nome: string };

type Props = {
  ehMestre: boolean;
  personagens: Pers[];
  itens: ItemMochila[];
};

type Resultado = { error: { message: string } | null };

export function MochilaCliente({ ehMestre, personagens, itens }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [personagemId, setPersonagemId] = useState(personagens[0]?.id ?? "");
  const [nome, setNome] = useState("");
  const [qtd, setQtd] = useState("1");
  const [obs, setObs] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const doPersonagem = personagens.find((p) => p.id === personagemId);
  const lista = useMemo(
    () => itens.filter((i) => i.character_id === personagemId),
    [itens, personagemId]
  );

  // Mudanças na mochila recarregam os dados do servidor (respeita RLS)
  useEffect(() => {
    const canal = supabase
      .channel("mochila")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "itens_mochila" },
        () => router.refresh()
      )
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

  async function adicionar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!doPersonagem) {
      setErro("Escolha um personagem.");
      return;
    }
    if (!nomeItemValido(nome)) {
      setErro("Dê um nome ao item (até 80 caracteres).");
      return;
    }
    const q = quantidadeValida(qtd);
    if (q === null) {
      setErro("Quantidade: use um número inteiro, ex.: 1.");
      return;
    }
    const ok = await chamar(() =>
      supabase.from("itens_mochila").insert({
        character_id: doPersonagem.id,
        nome: nome.trim(),
        quantidade: q,
        observacao: obs.trim() || null,
      })
    );
    if (ok) {
      setNome("");
      setQtd("1");
      setObs("");
    }
  }

  const definirQuantidade = (item: ItemMochila, n: number) =>
    chamar(() =>
      supabase
        .from("itens_mochila")
        .update({ quantidade: Math.max(0, n) })
        .eq("id", item.id)
    );

  const salvarObservacao = (item: ItemMochila, texto: string) =>
    chamar(() =>
      supabase
        .from("itens_mochila")
        .update({ observacao: texto.trim() || null })
        .eq("id", item.id)
    );

  const remover = (item: ItemMochila) => {
    if (!window.confirm(`Remover ${item.nome} da mochila?`)) return;
    return chamar(() => supabase.from("itens_mochila").delete().eq("id", item.id));
  };

  return (
    <section className="painel">
      <h2>Mochila</h2>

      {erro && <div className="erro" role="alert">{erro}</div>}

      {personagens.length === 0 ? (
        <p className="note">Você ainda não tem personagem. Abra a aba Ficha primeiro.</p>
      ) : (
        <>
          {personagens.length > 1 && (
            <>
              <label className="rotulo" htmlFor="mochila-pers">Personagem</label>
              <select
                id="mochila-pers"
                value={personagemId}
                onChange={(e) => setPersonagemId(e.target.value)}
              >
                {personagens.map((p) => (
                  <option key={p.id} value={p.id}>{p.nome}</option>
                ))}
              </select>
            </>
          )}

          {lista.length === 0 && <p className="note">Mochila vazia.</p>}

          <ul className="lista" style={{ marginTop: 12 }}>
            {lista.map((item) => (
              <LinhaItem
                key={item.id}
                item={item}
                ocupado={ocupado}
                onQuantidade={definirQuantidade}
                onObservacao={salvarObservacao}
                onRemover={remover}
              />
            ))}
          </ul>

          <h3 className="subtitulo">Adicionar item</h3>
          <form className="form" onSubmit={adicionar}>
            <label className="rotulo" htmlFor="item-nome">Item</label>
            <input id="item-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
            <label className="rotulo" htmlFor="item-qtd">Quantidade</label>
            <input
              id="item-qtd"
              inputMode="numeric"
              value={qtd}
              onChange={(e) => setQtd(e.target.value)}
            />
            <label className="rotulo" htmlFor="item-obs">Observação (opcional)</label>
            <textarea id="item-obs" value={obs} onChange={(e) => setObs(e.target.value)} />
            <button className="btn" type="submit" disabled={ocupado}>Adicionar à mochila</button>
          </form>
        </>
      )}
    </section>
  );
}

function LinhaItem({
  item,
  ocupado,
  onQuantidade,
  onObservacao,
  onRemover,
}: {
  item: ItemMochila;
  ocupado: boolean;
  onQuantidade: (item: ItemMochila, n: number) => Promise<boolean>;
  onObservacao: (item: ItemMochila, texto: string) => Promise<boolean>;
  onRemover: (item: ItemMochila) => Promise<boolean | undefined> | undefined;
}) {
  const [qtdTexto, setQtdTexto] = useState(String(item.quantidade));
  const [obs, setObs] = useState(item.observacao ?? "");
  useEffect(() => setQtdTexto(String(item.quantidade)), [item.quantidade]);
  useEffect(() => setObs(item.observacao ?? ""), [item.observacao]);

  function salvarQuantidade() {
    const n = quantidadeValida(qtdTexto);
    if (n === null) {
      setQtdTexto(String(item.quantidade));
      return;
    }
    if (n !== item.quantidade) onQuantidade(item, n);
  }

  return (
    <li className="imp">
      <div className="imp-topo">
        <strong>{item.nome}</strong>
        <span className="tag">x{item.quantidade}</span>
      </div>

      <div className="mochila-controles">
        <button
          className="btn-ajuste menos"
          type="button"
          aria-label={`Diminuir ${item.nome}`}
          disabled={ocupado || item.quantidade <= 0}
          onClick={() => onQuantidade(item, item.quantidade - 1)}
        >
          −1
        </button>
        <input
          className="qtd"
          inputMode="numeric"
          aria-label={`Quantidade de ${item.nome}`}
          value={qtdTexto}
          disabled={ocupado}
          onChange={(e) => setQtdTexto(e.target.value)}
          onBlur={salvarQuantidade}
        />
        <button
          className="btn-ajuste mais"
          type="button"
          aria-label={`Aumentar ${item.nome}`}
          disabled={ocupado}
          onClick={() => onQuantidade(item, item.quantidade + 1)}
        >
          +1
        </button>
      </div>

      <textarea
        aria-label={`Observação de ${item.nome}`}
        value={obs}
        disabled={ocupado}
        onChange={(e) => setObs(e.target.value)}
        onBlur={() => {
          if ((item.observacao ?? "") !== obs.trim()) onObservacao(item, obs);
        }}
        placeholder="Observação"
      />

      <button
        className="btn btn-perigo"
        type="button"
        disabled={ocupado}
        onClick={() => onRemover(item)}
      >
        Remover item
      </button>
    </li>
  );
}

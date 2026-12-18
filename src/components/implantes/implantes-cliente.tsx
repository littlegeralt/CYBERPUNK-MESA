"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Medidor } from "@/components/ui/medidor";
import {
  CATEGORIAS_IMPLANTE,
  FORMATO_HUMANIDADE,
  rotuloCategoria,
  rotuloStatus,
  type Catalogo,
  type Instalado,
  type Oferta,
  type Personagem,
} from "@/lib/regras/implantes";

type Props = {
  ehMestre: boolean;
  implantesLiberadas: boolean;
  catalogo: Catalogo[];
  personagens: Personagem[];
  ofertas: Oferta[];
  instalados: Instalado[];
  nomes: Record<string, string>;
};

type Supa = ReturnType<typeof createClient>;
type Resultado = { error: { message: string } | null };

export function ImplantesCliente({
  ehMestre,
  implantesLiberadas,
  catalogo,
  personagens,
  ofertas,
  instalados,
  nomes,
}: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  // Qualquer mudança nas tabelas de implantes ou nos saldos recarrega os dados do servidor
  useEffect(() => {
    const atualizar = () => router.refresh();
    const canal = supabase
      .channel("implantes-mesa")
      .on("postgres_changes", { event: "*", schema: "public", table: "implant_offers" }, atualizar)
      .on("postgres_changes", { event: "*", schema: "public", table: "character_implants" }, atualizar)
      .on("postgres_changes", { event: "*", schema: "public", table: "implant_catalog" }, atualizar)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "characters" }, atualizar)
      .subscribe();

    return () => {
      supabase.removeChannel(canal);
    };
  }, [supabase, router]);

  const catPorId = useMemo(() => Object.fromEntries(catalogo.map((c) => [c.id, c])), [catalogo]);
  const perPorId = useMemo(() => Object.fromEntries(personagens.map((p) => [p.id, p])), [personagens]);
  const meu = personagens[0];

  const ofertasVisiveis = ehMestre ? ofertas : ofertas.filter((o) => o.status === "liberado");

  async function executar(chave: string, acao: () => PromiseLike<Resultado>) {
    setErro(null);
    setOcupado(chave);
    const { error } = await acao();
    setOcupado(null);
    if (error) setErro(error.message);
    else router.refresh();
  }

  async function alternarAcesso() {
    setErro(null);
    setOcupado("acesso");
    const { error } = await supabase
      .from("config_mesa")
      .update({ implantes_liberadas: !implantesLiberadas })
      .eq("id", 1);
    setOcupado(null);
    if (error) setErro(error.message);
    else router.refresh();
  }

  async function apagarCatalogo(c: Catalogo) {
    const pergunta =
      "Apagar \"" + c.nome + "\" do catálogo? Ofertas ainda não compradas também serão removidas.";
    if (!window.confirm(pergunta)) return;
    setErro(null);
    setOcupado("apagar:" + c.id);
    const { error } = await supabase.rpc("apagar_implante_catalogo", { p_catalogo_id: c.id });
    setOcupado(null);
    if (error) setErro(error.message);
    else router.refresh();
  }

  const comprar = (o: Oferta) =>
    executar("comprar:" + o.id, () => supabase.rpc("comprar_implante", { p_offer_id: o.id }));

  const mudarStatus = (o: Oferta, status: Oferta["status"]) =>
    executar("status:" + o.id, () =>
      supabase.from("implant_offers").update({ status }).eq("id", o.id)
    );

  return (
    <>
      {erro && <div className="erro" role="alert">{erro}</div>}

      {ehMestre && (
        <section className="painel">
          <h2>Acesso dos players</h2>
          <p className="note">
            {implantesLiberadas
              ? "A aba Implantes está liberada: os players veem o catálogo e podem comprar."
              : "A aba Implantes está bloqueada: os players não veem nem compram implantes."}
          </p>
          <button
            className={implantesLiberadas ? "btn btn-perigo" : "btn"}
            type="button"
            disabled={ocupado !== null}
            onClick={alternarAcesso}
          >
            {implantesLiberadas ? "Bloquear aba para os players" : "Liberar aba para os players"}
          </button>
        </section>
      )}

      {!ehMestre &&
        (meu ? (
          <section className="painel">
            <h2>Seu saldo</h2>
            <p>
              eb$ <strong>{meu.eb}</strong> · Humanidade{" "}
              <strong>
                {meu.humanidade}/{meu.humanidade_max}
              </strong>
            </p>
            <Medidor rotulo="Humanidade" atual={meu.humanidade} max={meu.humanidade_max} tom="auto" />
          </section>
        ) : (
          <section className="painel">
            <p className="note">Você ainda não tem ficha. Abra a aba Ficha primeiro.</p>
          </section>
        ))}

      <section className="painel">
        <h2>{ehMestre ? "Ofertas da mesa" : "Disponíveis para compra"}</h2>
        {ofertasVisiveis.length === 0 && <p className="note">Nenhum implante liberado.</p>}

        <ul className="lista">
          {ofertasVisiveis.map((o) => {
            const c = catPorId[o.catalogo_id];
            if (!c) return null;
            const semEb = !ehMestre && meu != null && meu.eb < o.preco_eb;
            const nomeDono = nomes[o.character_id] ?? perPorId[o.character_id]?.nome ?? "Personagem";

            return (
              <li key={o.id} className={"imp " + o.status}>
                <div className="imp-topo">
                  <strong>{c.nome}</strong>
                  <span className="tag">{rotuloCategoria(c.categoria)}</span>
                </div>
                {c.descricao && <p className="note">{c.descricao}</p>}
                <div className="imp-custos">
                  <span>eb$ {o.preco_eb}</span>
                  <span>Humanidade {c.custo_humanidade}</span>
                </div>

                {ehMestre ? (
                  <>
                    <div className="tag">
                      {nomeDono} · {rotuloStatus(o.status)}
                    </div>
                    <div className="acoes">
                      {o.status === "liberado" && (
                        <button
                          className="btn btn-perigo"
                          type="button"
                          disabled={ocupado !== null}
                          onClick={() => mudarStatus(o, "cancelado")}
                        >
                          Cancelar oferta
                        </button>
                      )}
                      {o.status === "cancelado" && (
                        <button
                          className="btn"
                          type="button"
                          disabled={ocupado !== null}
                          onClick={() => mudarStatus(o, "liberado")}
                        >
                          Liberar de novo
                        </button>
                      )}
                    </div>
                  </>
                ) : (
                  <button
                    className="btn"
                    type="button"
                    disabled={semEb || ocupado !== null}
                    onClick={() => comprar(o)}
                  >
                    {ocupado === "comprar:" + o.id
                      ? "Comprando..."
                      : semEb
                      ? "eb$ insuficientes"
                      : "Comprar por " + o.preco_eb + " eb$"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="painel">
        <h2>Instalados</h2>
        {instalados.length === 0 && <p className="note">Nada instalado ainda.</p>}
        <ul className="lista">
          {instalados.map((i) => (
            <li key={i.id} className="imp comprado">
              <div className="imp-topo">
                <strong>{i.nome}</strong>
                <span className="tag">{rotuloCategoria(i.categoria)}</span>
              </div>
              <div className="tag">
                {ehMestre ? (nomes[i.character_id] ?? "Personagem") + " · " : ""}
                eb$ pago {i.eb_pago} · Humanidade perdida {i.hum_perdida}
              </div>
              {i.detalhe_humanidade && <div className="tag">Rolagem: {i.detalhe_humanidade}</div>}
            </li>
          ))}
        </ul>
      </section>

      {ehMestre && (
        <>
          <section className="painel">
            <h2>Liberar implante</h2>
            <LiberarImplante
              supabase={supabase}
              personagens={personagens}
              catalogo={catalogo}
              onErro={setErro}
              onFeito={() => router.refresh()}
            />
          </section>

          <section className="painel">
            <h2>Novo item no catálogo</h2>
            <NovoItemCatalogo
              supabase={supabase}
              onErro={setErro}
              onFeito={() => router.refresh()}
            />
            {catalogo.length > 0 && (
              <ul className="lista" style={{ marginTop: 16 }}>
                {catalogo.map((c) => (
                  <li key={c.id} className="imp">
                    <div className="imp-topo">
                      <strong>{c.nome}</strong>
                      <span className="tag">{rotuloCategoria(c.categoria)}</span>
                    </div>
                    <div className="tag">
                      eb$ {c.custo_eb} · Humanidade {c.custo_humanidade}
                    </div>
                    <button
                      className="btn btn-perigo"
                      type="button"
                      disabled={ocupado !== null}
                      onClick={() => apagarCatalogo(c)}
                    >
                      {ocupado === "apagar:" + c.id ? "Apagando..." : "Apagar item"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}

function LiberarImplante({
  supabase,
  personagens,
  catalogo,
  onErro,
  onFeito,
}: {
  supabase: Supa;
  personagens: Personagem[];
  catalogo: Catalogo[];
  onErro: (m: string | null) => void;
  onFeito: () => void;
}) {
  const [personagemId, setPersonagemId] = useState(personagens[0]?.id ?? "");
  const [catalogoId, setCatalogoId] = useState(catalogo[0]?.id ?? "");
  const [preco, setPreco] = useState(String(catalogo[0]?.custo_eb ?? 0));

  function escolherItem(id: string) {
    setCatalogoId(id);
    const c = catalogo.find((x) => x.id === id);
    if (c) setPreco(String(c.custo_eb));
  }

  async function liberar() {
    onErro(null);
    if (!personagemId || !catalogoId) {
      onErro("Escolha o personagem e o implante.");
      return;
    }
    const { error } = await supabase.from("implant_offers").upsert(
      {
        character_id: personagemId,
        catalogo_id: catalogoId,
        preco_eb: Math.max(0, Math.trunc(Number(preco) || 0)),
        status: "liberado",
      },
      { onConflict: "character_id,catalogo_id" }
    );
    if (error) {
      onErro(error.message);
      return;
    }
    onFeito();
  }

  if (personagens.length === 0 || catalogo.length === 0) {
    return (
      <p className="note">Cadastre um personagem e um item no catálogo antes de liberar.</p>
    );
  }

  return (
    <div className="form">
      <label className="rotulo" htmlFor="imp-personagem">Personagem</label>
      <select id="imp-personagem" value={personagemId} onChange={(e) => setPersonagemId(e.target.value)}>
        {personagens.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </select>

      <label className="rotulo" htmlFor="imp-item">Implante</label>
      <select id="imp-item" value={catalogoId} onChange={(e) => escolherItem(e.target.value)}>
        {catalogo.map((c) => (
          <option key={c.id} value={c.id}>
            {c.nome}
          </option>
        ))}
      </select>

      <label className="rotulo" htmlFor="imp-preco">Preço em eb$</label>
      <input
        id="imp-preco"
        inputMode="numeric"
        value={preco}
        onChange={(e) => setPreco(e.target.value)}
      />

      <button className="btn" type="button" onClick={liberar}>
        Liberar para compra
      </button>
    </div>
  );
}

function NovoItemCatalogo({
  supabase,
  onErro,
  onFeito,
}: {
  supabase: Supa;
  onErro: (m: string | null) => void;
  onFeito: () => void;
}) {
  const [nome, setNome] = useState("");
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_IMPLANTE[0][0]);
  const [descricao, setDescricao] = useState("");
  const [custoEb, setCustoEb] = useState("0");
  const [custoHum, setCustoHum] = useState("0");
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onErro(null);

    const hum = custoHum.trim();
    if (!nome.trim()) {
      onErro("Dê um nome ao implante.");
      return;
    }
    if (!FORMATO_HUMANIDADE.test(hum)) {
      onErro("Custo de Humanidade: use um número (ex.: 2) ou dados (ex.: 1d6, 3d6).");
      return;
    }

    setSalvando(true);
    const { error } = await supabase.from("implant_catalog").insert({
      nome: nome.trim(),
      categoria,
      descricao: descricao.trim() || null,
      custo_eb: Math.max(0, Math.trunc(Number(custoEb) || 0)),
      custo_humanidade: hum,
    });
    setSalvando(false);

    if (error) {
      onErro(error.message);
      return;
    }
    setNome("");
    setDescricao("");
    onFeito();
  }

  return (
    <form onSubmit={salvar} className="form">
      <label className="rotulo" htmlFor="cat-nome">Nome</label>
      <input id="cat-nome" value={nome} onChange={(e) => setNome(e.target.value)} />

      <label className="rotulo" htmlFor="cat-cat">Categoria</label>
      <select id="cat-cat" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
        {CATEGORIAS_IMPLANTE.map(([valor, rotulo]) => (
          <option key={valor} value={valor}>
            {rotulo}
          </option>
        ))}
      </select>

      <label className="rotulo" htmlFor="cat-desc">Descrição</label>
      <textarea id="cat-desc" value={descricao} onChange={(e) => setDescricao(e.target.value)} />

      <label className="rotulo" htmlFor="cat-eb">Custo padrão em eb$</label>
      <input id="cat-eb" inputMode="numeric" value={custoEb} onChange={(e) => setCustoEb(e.target.value)} />

      <label className="rotulo" htmlFor="cat-hum">Custo de Humanidade (ex.: 2 ou 1d6)</label>
      <input id="cat-hum" value={custoHum} onChange={(e) => setCustoHum(e.target.value)} />

      <button className="btn" type="submit" disabled={salvando}>
        {salvando ? "Salvando..." : "Adicionar ao catálogo"}
      </button>
    </form>
  );
}


"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  REGIOES,
  estadoFerimento,
  formulaValida,
  rotuloEstado,
  traduzirErro,
  type Regiao,
} from "@/lib/regras/combate";

type Obj = Record<string, any>;

type Props = {
  personagens: Obj[];
  armas: Obj[];
  armaduras: Obj[];
  feridas: Obj[];
  eventos: Obj[];
};

export function CombateCliente({ personagens, armas, armaduras, feridas, eventos }: Props) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [armaId, setArmaId] = useState(armas[0]?.id ?? "");
  const [alvoId, setAlvoId] = useState(personagens[0]?.id ?? "");
  const [regiao, setRegiao] = useState<Regiao>("corpo");
  const [ajuste, setAjuste] = useState("0");

  const nomePer = useMemo(
    () => Object.fromEntries(personagens.map((p) => [p.id, p.nome])),
    [personagens]
  );

  // Qualquer mudança nas tabelas do combate recarrega os dados do servidor
  useEffect(() => {
    const atualizar = () => router.refresh();
    const canal = supabase
      .channel("combate-mesa")
      .on("postgres_changes", { event: "*", schema: "public", table: "eventos_combate" }, atualizar)
      .on("postgres_changes", { event: "*", schema: "public", table: "characters" }, atualizar)
      .on("postgres_changes", { event: "*", schema: "public", table: "wounds" }, atualizar)
      .on("postgres_changes", { event: "*", schema: "public", table: "armors" }, atualizar)
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, [supabase, router]);

  async function chamar(chave: string, acao: () => PromiseLike<any>) {
    setErro(null);
    setAviso(null);
    setOcupado(chave);
    const r = await acao();
    setOcupado(null);
    if (r?.error) {
      setErro(traduzirErro(r.error.message));
      return null;
    }
    router.refresh();
    return r?.data ?? true;
  }

  async function atacar() {
    const r = await chamar("atacar", () =>
      supabase.rpc("aplicar_dano_arma", { p_alvo_id: alvoId, p_arma_id: armaId, p_regiao: regiao })
    );
    if (r) {
      setAviso(
        `Dano aplicado: ${r.total}. PV restante: ${r.pv_restante}.${r.critica ? " Lesão crítica!" : ""}`
      );
    }
  }

  async function salvarMorte(id: string) {
    const r = await chamar(`morte:${id}`, () =>
      supabase.rpc("rolar_salvacao_morte", { p_character_id: id, p_ajuste: Number(ajuste) || 0 })
    );
    if (r) setAviso(r.passou ? "Passou na salvação de morte." : "Falhou: o personagem morreu.");
  }

  const novoTurno = (id: string) =>
    chamar(`turno:${id}`, () => supabase.rpc("avancar_turno_morte", { p_character_id: id }));

  async function cadastrarArma(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const dano = String(f.get("dano") ?? "").trim();
    if (!formulaValida(dano)) {
      setErro("Dano: use uma fórmula como 2d6.");
      return;
    }
    const ok = await chamar("arma", () =>
      supabase.from("weapons").insert({
        character_id: String(f.get("personagem")),
        nome: String(f.get("nome") ?? "").trim() || "Arma",
        dano,
        municao_max: Number(f.get("municao")) || null,
      })
    );
    if (ok) e.currentTarget.reset();
  }

  async function cadastrarArmadura(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const ok = await chamar("armadura", () =>
      supabase.from("armors").insert({
        character_id: String(f.get("personagem")),
        nome: String(f.get("nome") ?? "").trim() || "Armadura",
        pb: Number(f.get("pb")) || 0,
        penalidade: Number(f.get("penalidade")) || 0,
        regiao: String(f.get("regiao")),
        equipada: f.get("equipada") === "on",
      })
    );
    if (ok) e.currentTarget.reset();
  }

  const alternarEquipada = (a: Obj) =>
    chamar(`equip:${a.id}`, () =>
      supabase.from("armors").update({ equipada: !a.equipada }).eq("id", a.id)
    );

  const salvarLesao = (w: Obj, campos: Obj) =>
    chamar(`lesao:${w.id}`, () => supabase.from("wounds").update(campos).eq("id", w.id));

  return (
    <>
      {erro && <div className="erro" role="alert">{erro}</div>}
      {aviso && <div className="aviso" role="status">{aviso}</div>}

      <section className="painel">
        <h2>Atacar</h2>
        {armas.length === 0 || personagens.length === 0 ? (
          <p className="note">Cadastre uma arma e um personagem para atacar.</p>
        ) : (
          <div className="form">
            <label className="rotulo" htmlFor="ata-arma">Arma</label>
            <select id="ata-arma" value={armaId} onChange={(e) => setArmaId(e.target.value)}>
              {armas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nome} ({a.dano}) · {nomePer[a.character_id] ?? "Personagem"}
                </option>
              ))}
            </select>

            <label className="rotulo" htmlFor="ata-alvo">Alvo</label>
            <select id="ata-alvo" value={alvoId} onChange={(e) => setAlvoId(e.target.value)}>
              {personagens.map((p) => (
                <option key={p.id} value={p.id}>{p.nome}</option>
              ))}
            </select>

            <label className="rotulo" htmlFor="ata-regiao">Região atingida</label>
            <select id="ata-regiao" value={regiao} onChange={(e) => setRegiao(e.target.value as Regiao)}>
              {REGIOES.map(([v, r]) => (
                <option key={v} value={v}>{r}</option>
              ))}
            </select>

            <button className="btn" type="button" disabled={ocupado !== null} onClick={atacar}>
              {ocupado === "atacar" ? "Aplicando..." : "Aplicar dano"}
            </button>
          </div>
        )}
      </section>

      <section className="painel">
        <h2>Estado e salvação de morte</h2>
        <label className="rotulo" htmlFor="ajuste">Ajuste manual da salvação (opcional)</label>
        <input id="ajuste" inputMode="numeric" value={ajuste} onChange={(e) => setAjuste(e.target.value)} />
        <ul className="lista" style={{ marginTop: 12 }}>
          {personagens.map((p) => {
            const estado = estadoFerimento(p.pv_atual, p.pv_max);
            return (
              <li key={p.id} className={`imp ${estado === "mortal" ? "cancelado" : estado === "grave" ? "liberado" : ""}`}>
                <div className="imp-topo">
                  <strong>{p.nome}</strong>
                  <span className="tag">PV {p.pv_atual}/{p.pv_max}</span>
                </div>
                <div className="tag">
                  {rotuloEstado(estado)}
                  {p.falecido ? " · MORTO" : ""}
                  {estado === "mortal" ? ` · penalidade +${p.salvacao_penalidade}` : ""}
                </div>
                {estado === "mortal" && !p.falecido && (
                  <div className="acoes">
                    <button className="btn" type="button" disabled={ocupado !== null} onClick={() => salvarMorte(p.id)}>
                      Rolar salvação de morte
                    </button>
                    <button className="btn btn-secundario" type="button" disabled={ocupado !== null} onClick={() => novoTurno(p.id)}>
                      Novo turno (+1 penalidade)
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="painel">
        <h2>Armaduras</h2>
        <ul className="lista">
          {armaduras.map((a) => (
            <li key={a.id} className={`imp ${a.equipada ? "comprado" : ""}`}>
              <div className="imp-topo">
                <strong>{a.nome}</strong>
                <span className="tag">{a.regiao === "cabeca" ? "Cabeça" : "Corpo"}</span>
              </div>
              <div className="tag">
                {nomePer[a.character_id] ?? "Personagem"} · PB {a.pb} · penalidade -{a.penalidade}
              </div>
              <button className="btn btn-secundario" type="button" disabled={ocupado !== null} onClick={() => alternarEquipada(a)}>
                {a.equipada ? "Desequipar" : "Equipar"}
              </button>
            </li>
          ))}
        </ul>

        <h2 style={{ marginTop: 20 }}>Nova armadura</h2>
        <form className="form" onSubmit={cadastrarArmadura}>
          <label className="rotulo" htmlFor="arm-pers">Personagem</label>
          <select id="arm-pers" name="personagem" required>
            {personagens.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <label className="rotulo" htmlFor="arm-nome">Nome</label>
          <input id="arm-nome" name="nome" />
          <label className="rotulo" htmlFor="arm-pb">PB (SP)</label>
          <input id="arm-pb" name="pb" inputMode="numeric" defaultValue="0" />
          <label className="rotulo" htmlFor="arm-pen">Penalidade (REF, DES, MOV)</label>
          <input id="arm-pen" name="penalidade" inputMode="numeric" defaultValue="0" />
          <label className="rotulo" htmlFor="arm-reg">Região</label>
          <select id="arm-reg" name="regiao">
            {REGIOES.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
          <label className="check"><input type="checkbox" name="equipada" /> Equipada</label>
          <button className="btn" type="submit" disabled={ocupado !== null}>Adicionar armadura</button>
        </form>
      </section>

      <section className="painel">
        <h2>Armas</h2>
        <form className="form" onSubmit={cadastrarArma}>
          <label className="rotulo" htmlFor="arma-pers">Personagem</label>
          <select id="arma-pers" name="personagem" required>
            {personagens.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <label className="rotulo" htmlFor="arma-nome">Nome da arma</label>
          <input id="arma-nome" name="nome" />
          <label className="rotulo" htmlFor="arma-dano">Dano (ex.: 2d6)</label>
          <input id="arma-dano" name="dano" required />
          <label className="rotulo" htmlFor="arma-mun">Munição máxima</label>
          <input id="arma-mun" name="municao" inputMode="numeric" />
          <button className="btn" type="submit" disabled={ocupado !== null}>Adicionar arma</button>
        </form>
      </section>

      <section className="painel">
        <h2>Lesões</h2>
        {feridas.length === 0 && <p className="note">Nenhuma lesão registrada.</p>}
        <ul className="lista">
          {feridas.map((w) => (
            <li key={w.id} className="imp">
              <div className="tag">{nomePer[w.character_id] ?? "Personagem"}</div>
              <LesaoEditor w={w} onSalvar={salvarLesao} />
            </li>
          ))}
        </ul>
      </section>

      <section className="painel">
        <h2>Log de combate</h2>
        {eventos.length === 0 && <p className="note">Nenhum evento ainda.</p>}
        <ol className="log">
          {eventos.map((e) => (
            <li key={e.id} className="log-item">
              <div className="log-topo">
                <strong>{nomePer[e.character_id] ?? "Personagem"}</strong>
                <span className="log-hora">
                  {e.created_at && !Number.isNaN(new Date(e.created_at).getTime())
                    ? new Date(e.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
                    : "--:--"}
                </span>
              </div>
              <div>{e.descricao}</div>
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

function LesaoEditor({
  w,
  onSalvar,
}: {
  w: Obj;
  onSalvar: (w: Obj, campos: Obj) => Promise<unknown>;
}) {
  const [texto, setTexto] = useState<string>(w.descricao ?? "");
  return (
    <div className="form">
      <input
        aria-label="Nome da lesão"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={() => {
          if (texto.trim() && texto !== w.descricao) onSalvar(w, { descricao: texto.trim() });
        }}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={!!w.curada}
          onChange={(e) => onSalvar(w, { curada: e.target.checked })}
        />
        Curada
      </label>
    </div>
  );
}

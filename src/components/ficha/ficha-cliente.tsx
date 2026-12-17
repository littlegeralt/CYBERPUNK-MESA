"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { STATS, NOME_ATRIBUTO, gravementeFerido } from "@/lib/regras/ficha";
import { rotuloCategoria } from "@/lib/regras/implantes";
import { Medidor } from "@/components/ui/medidor";

type Obj = Record<string, any>;

type Props = {
  ficha: Obj;
  skills: Obj[];
  weapons: Obj[];
  armors: Obj[];
  equipamentos: Obj[];
  relacoes: Obj[];
  cyberware: Obj[];
  rolagens: Obj[];
  ehMestre: boolean;
};

const CATEGORIAS = [
  "Atenção", "Corporais", "Condução", "Educação", "Luta",
  "Performance", "Armas", "Sociais", "Técnicas",
];

const SUBESPECIALIZAVEIS = ["Idioma", "Especialista Local", "Ciência", "Tocar Instrumento"];

const SLOTS: [string, string][] = [
  ["ciberaudio", "Ciberáudio"],
  ["equipamento_neural", "Equipamento neural"],
  ["ciberoptico_esq", "Ciberóptico esquerdo"],
  ["ciberoptico_dir", "Ciberóptico direito"],
  ["ciberbraco_esq", "Ciberbraço esquerdo"],
  ["ciberbraco_dir", "Ciberbraço direito"],
  ["ciberperna_esq", "Ciberperna esquerda"],
  ["ciberperna_dir", "Ciberperna direita"],
  ["cyberware_interno", "Cyberware interno"],
  ["cyberware_externo", "Cyberware externo"],
  ["cibermoda", "Cibermoda"],
  ["borgware", "Borgware"],
];

const FLUXO: [string, string][] = [
  ["origens_culturais", "Origens culturais"],
  ["personalidade", "Personalidade"],
  ["estilo_roupas", "Estilo das roupas"],
  ["estilo_cabelo", "Estilo do cabelo"],
  ["valoriza", "O que você mais valoriza?"],
  ["opiniao_maioria", "Qual a sua opinião em relação à maioria das pessoas?"],
  ["pessoa_valoriza", "Pessoa que mais valoriza"],
  ["objeto_valoriza", "Objeto que mais valoriza"],
  ["antecedente_familiar", "Antecedente familiar"],
  ["ambiente_infancia", "Ambiente da sua infância"],
  ["tragedia_familiar", "Tragédia familiar"],
  ["objetivo_vida", "Objetivo de vida"],
  ["aliados", "Aliados"],
  ["moda_estilo", "Moda / estilo"],
];

const AtualizaCtx = createContext<(campo: string, valor: any) => void>(() => {});

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="painel">
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

function Editavel({
  tabela,
  id,
  campo,
  valor,
  label,
  numero,
  area,
  travado,
}: {
  tabela: string;
  id: string;
  campo: string;
  valor: any;
  label?: string;
  numero?: boolean;
  area?: boolean;
  travado?: boolean;
}) {
  const supabase = useMemo(() => createClient(), []);
  const atualiza = useContext(AtualizaCtx);
  const texto = (x: any) => (x == null ? "" : String(x));
  const [v, setV] = useState(texto(valor));
  const [erro, setErro] = useState<string | null>(null);
  const ultimo = useRef(numero && valor == null ? "0" : texto(valor));

  useEffect(() => {
    setV(texto(valor));
    ultimo.current = numero && valor == null ? "0" : texto(valor);
  }, [valor, numero]);

  async function salvar() {
    const novo: string | number = numero ? (v === "" ? 0 : Number(v)) : v;
    const novoStr = String(novo);
    if (novoStr === ultimo.current) return;

    const { error } = await supabase.from(tabela).update({ [campo]: novo }).eq("id", id);
    if (error) {
      setErro(error.message);
      return;
    }
    setErro(null);
    ultimo.current = novoStr;
    if (tabela === "characters") atualiza(campo, novo);
  }

  const props = {
    value: v,
    disabled: travado,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV(e.target.value),
    onBlur: salvar,
    "aria-label": label ?? campo,
  };

  return (
    <div className="campo">
      {label && <label>{label}</label>}
      {area ? (
        <textarea {...props} />
      ) : (
        <input type={numero ? "number" : "text"} inputMode={numero ? "numeric" : "text"} {...props} />
      )}
      {erro && <span className="erro">{erro}</span>}
    </div>
  );
}

function Marcador({ id, campo, valor, label }: { id: string; campo: string; valor: boolean; label: string }) {
  const supabase = useMemo(() => createClient(), []);
  const atualiza = useContext(AtualizaCtx);
  return (
    <label className="linha">
      <input
        type="checkbox"
        checked={valor}
        onChange={async (e) => {
          const novo = e.target.checked;
          const { error } = await supabase.from("characters").update({ [campo]: novo }).eq("id", id);
          if (!error) atualiza(campo, novo);
        }}
      />
      <span className="nome">{label}</span>
    </label>
  );
}

function Pericia({
  s,
  attrVal,
  onRolar,
}: {
  s: Obj;
  attrVal: number;
  onRolar: (origem: string, atributo: string, nivel: number) => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [nivel, setNivel] = useState<number>(s.nivel ?? 0);

  useEffect(() => {
    setNivel(s.nivel ?? 0);
  }, [s.nivel]);

  return (
    <div className="linha">
      <div className="nome">
        {s.nome}
        {s.multiplicador === 2 && " (x2)"}
        <div className="tag">
          {s.atributo} {attrVal}
        </div>
      </div>
      <input
        type="number"
        aria-label={`Nível de ${s.nome}`}
        value={nivel}
        onChange={(e) => setNivel(Math.max(0, Number(e.target.value) || 0))}
        onBlur={async () => {
          await supabase.from("skills").update({ nivel }).eq("id", s.id);
        }}
      />
      <span className="valor" title="BASE = NVL + ATR">
        {nivel + attrVal}
      </span>
      <button className="btn-rolar" type="button" onClick={() => onRolar(s.nome, s.atributo, nivel)}>
        Rolar
      </button>
    </div>
  );
}

type Coluna = { campo: string; label: string; numero?: boolean; area?: boolean };

function Lista({
  tabela,
  characterId,
  inicial,
  colunas,
  extra,
  rotulo,
}: {
  tabela: string;
  characterId: string;
  inicial: Obj[];
  colunas: Coluna[];
  extra: Obj;
  rotulo: string;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [itens, setItens] = useState<Obj[]>(inicial);

  useEffect(() => {
    setItens(inicial);
  }, [inicial]);

  async function adicionar() {
    const { data, error } = await supabase
      .from(tabela)
      .insert({ character_id: characterId, ...extra })
      .select("*")
      .single();
    if (!error && data) setItens((p) => [...p, data]);
  }

  async function remover(itemId: string) {
    const { error } = await supabase.from(tabela).delete().eq("id", itemId);
    if (!error) setItens((p) => p.filter((x) => x.id !== itemId));
  }

  return (
    <div>
      {itens.map((it, n) => (
        <div className="item" key={it.id}>
          {colunas.map((c) => (
            <Editavel
              key={c.campo}
              tabela={tabela}
              id={it.id}
              campo={c.campo}
              valor={it[c.campo]}
              label={c.label}
              numero={c.numero}
              area={c.area}
            />
          ))}
          <button className="btn-sec" type="button" onClick={() => remover(it.id)}>
            Remover {rotulo} {n + 1}
          </button>
        </div>
      ))}
      <button className="btn-add" type="button" onClick={adicionar}>
        + Adicionar {rotulo}
      </button>
    </div>
  );
}

function Rolagem({ r }: { r: Obj }) {
  const extras: string[] = [
    ...(r.explosoes ?? []).map((d: number) => `+${d} (explosão)`),
    ...(r.falhas ?? []).map((d: number) => `-${d} (falha)`),
  ];
  return (
    <div className={`rolagem${r.falha_critica ? " falha" : ""}`}>
      <strong>{r.origem}</strong> ({r.atributo}) = <span className="valor">{r.total}</span>
      <div className="tag">
        d10: {r.dado_base}
        {extras.length ? ` · ${extras.join(" · ")}` : ""}
        {r.penalidade ? ` · penalidade -${r.penalidade}` : ""}
        {r.falha_critica ? " · FALHA CRÍTICA" : ""}
      </div>
    </div>
  );
}

export default function FichaCliente(p: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [dados, setDados] = useState<Obj>(p.ficha);
  const [rolagens, setRolagens] = useState<Obj[]>(p.rolagens);
  const [erroRolagem, setErroRolagem] = useState<string | null>(null);
  const id = dados.id as string;

  useEffect(() => {
    setDados(p.ficha);
  }, [p.ficha]);

  useEffect(() => {
    setRolagens(p.rolagens);
  }, [p.rolagens]);

  useEffect(() => {
    const canalRolagens = supabase
      .channel(`rolagens-${id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "rolagens", filter: `character_id=eq.${id}` },
        (payload) => {
          const nova = payload.new as Obj;
          setRolagens((prev) => [nova, ...prev.filter((r) => r.id !== nova.id)].slice(0, 30));
        }
      )
      .subscribe();

    const canalFicha = supabase
      .channel(`ficha-sync-${id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "characters", filter: `id=eq.${id}` },
        (payload) => {
          const atualizada = payload.new as Obj;
          setDados((prev) => ({ ...prev, ...atualizada }));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(canalRolagens);
      supabase.removeChannel(canalFicha);
    };
  }, [supabase, id]);

  async function rolar(origem: string, atributo: string, nivel: number) {
    setErroRolagem(null);
    const { data, error } = await supabase.rpc("rolar_teste", {
      p_character_id: id,
      p_origem: origem,
      p_atributo: atributo,
      p_nivel: nivel,
    });
    if (error) {
      setErroRolagem(error.message);
      return;
    }
    const r = data as Obj;
    setRolagens((prev) => [r, ...prev.filter((x) => x.id !== r.id)].slice(0, 30));
  }

  const attr = (s: string) => Number(dados[`attr_${s.toLowerCase()}`]) || 0;
  const pistaGrave = gravementeFerido(Number(dados.pv_atual) || 0, Number(dados.pv_max) || 0);
  const economiaTravada = !p.ehMestre;
  const atualiza = (campo: string, valor: any) => setDados((d) => ({ ...d, [campo]: valor }));

  const relacoesDo = (tipo: string) => p.relacoes.filter((r) => r.tipo === tipo);
  const cyberDo = (slot: string) => p.cyberware.filter((c) => c.slot === slot);

  return (
    <AtualizaCtx.Provider value={atualiza}>
      <Bloco titulo="Rolagens">
        {erroRolagem && <div className="erro">{erroRolagem}</div>}
        {rolagens.length === 0 ? (
          <p className="note">Nenhuma rolagem ainda.</p>
        ) : (
          rolagens.map((r) => <Rolagem key={r.id} r={r} />)
        )}
      </Bloco>

      <Bloco titulo="Identidade">
        <div className="grade">
          <Editavel tabela="characters" id={id} campo="nome" valor={dados.nome} label="Nome" />
          <Editavel tabela="characters" id={id} campo="papel" valor={dados.papel} label="Papel" />
          <Editavel tabela="characters" id={id} campo="habilidade_papel" valor={dados.habilidade_papel} label="Habilidade do papel" />
          <Editavel tabela="characters" id={id} campo="habilidade_papel_nivel" valor={dados.habilidade_papel_nivel} label="Nível" numero />
          <Editavel tabela="characters" id={id} campo="notas" valor={dados.notas} label="Notas" area />
        </div>
      </Bloco>

      <Bloco titulo="Atributos">
        <div className="atributos">
          {STATS.map((s) => {
            const campo = `attr_${s.toLowerCase()}`;
            return (
              <div className="atributo" key={s}>
                <b>{s}</b>
                <Editavel tabela="characters" id={id} campo={campo} valor={dados[campo]} label="Valor" numero />
                {(s === "SOR" || s === "EMP") && (
                  <Editavel
                    tabela="characters"
                    id={id}
                    campo={`de_${s.toLowerCase()}`}
                    valor={dados[`de_${s.toLowerCase()}`]}
                    label="DE"
                    numero
                  />
                )}
                <button className="btn-rolar" type="button" onClick={() => rolar(`Atributo ${s}`, s, 0)}>
                  Rolar
                </button>
              </div>
            );
          })}
        </div>
      </Bloco>

            <Bloco titulo="Status vitais">
        <Medidor rotulo="Pontos de vida" atual={Number(dados.pv_atual) || 0} max={Number(dados.pv_max) || 0} tom="auto" />
        <Medidor rotulo="Humanidade" atual={Number(dados.humanidade) || 0} max={Number(dados.humanidade_max) || 0} tom="auto" />
        <div className="grade">
          <Editavel tabela="characters" id={id} campo="pv_atual" valor={dados.pv_atual} label="Pontos de vida (atual)" numero />
          <Editavel tabela="characters" id={id} campo="pv_max" valor={dados.pv_max} label="Pontos de vida (DE)" numero />
          <Marcador id={id} campo="vitais_gravemente_ferido" valor={grave(dados)} label="Gravemente ferido (-2 em todas as ações)" />
          {pistaGrave && !dados.vitais_gravemente_ferido && (
            <p className="grav">Pela vida atual, o personagem está gravemente ferido. Marque a caixa acima.</p>
          )}
          <Editavel tabela="characters" id={id} campo="resistencia_morte" valor={dados.resistencia_morte} label="Resistência a morte" numero />
          <Editavel tabela="characters" id={id} campo="lesoes_criticas" valor={dados.lesoes_criticas} label="Lesões críticas" area />
          <Editavel tabela="characters" id={id} campo="vicios" valor={dados.vicios} label="Vícios" area />
          <Editavel tabela="characters" id={id} campo="humanidade" valor={dados.humanidade} label="Humanidade (atual)" numero travado={economiaTravada} />
          <Editavel tabela="characters" id={id} campo="humanidade_max" valor={dados.humanidade_max} label="Humanidade (DE)" numero travado={economiaTravada} />
        </div>
        {economiaTravada && (
          <p className="note">Humanidade e eb$ mudam pelo Mestre ou pelas compras de implantes.</p>
        )}
      </Bloco>

      <Bloco titulo="Perícias">
        {CATEGORIAS.map((cat) => (
          <div key={cat}>
            <h3 className="subtitulo">{cat}</h3>
            {p.skills
              .filter((s) => s.categoria === cat)
              .map((s) => (
                <div key={s.id}>
                  <Pericia s={s} attrVal={attr(s.atributo)} onRolar={rolar} />
                  {SUBESPECIALIZAVEIS.includes(s.nome) && (
                    <Editavel
                      tabela="skills"
                      id={s.id}
                      campo="subespecializacoes"
                      valor={s.subespecializacoes}
                      label={`Especializações de ${s.nome}`}
                      area
                    />
                  )}
                </div>
              ))}
          </div>
        ))}
      </Bloco>

      <Bloco titulo="Armas">
        <Lista
          tabela="weapons"
          characterId={id}
          inicial={p.weapons}
          rotulo="arma"
          extra={{ nome: "Nova arma" }}
          colunas={[
            { campo: "nome", label: "Arma" },
            { campo: "dano", label: "Dano" },
            { campo: "municao", label: "Munição", numero: true },
            { campo: "cdt", label: "CdT", numero: true },
            { campo: "notas", label: "Notas", area: true },
          ]}
        />
      </Bloco>

      <Bloco titulo="Armadura">
        <Editavel
          tabela="characters"
          id={id}
          campo="dano_armadura"
          valor={dados.dano_armadura}
          label="Penalidade total da armadura"
          numero
        />
        <p className="note">Penalidade aplicada em REF, DES e MOV</p>
        <Lista
          tabela="armors"
          characterId={id}
          inicial={p.armors}
          rotulo="armadura"
          extra={{ nome: "Armadura" }}
          colunas={[
            { campo: "nome", label: "Armadura" },
            { campo: "pb", label: "PB", numero: true },
            { campo: "penalidade", label: "Penalidade", numero: true },
            { campo: "notas", label: "Notas", area: true },
          ]}
        />
      </Bloco>

      <Bloco titulo="Equipamento e recursos">
        <Lista
          tabela="equipamentos"
          characterId={id}
          inicial={p.equipamentos}
          rotulo="item"
          extra={{ nome: "Novo item" }}
          colunas={[
            { campo: "nome", label: "Equipamento" },
            { campo: "quantidade", label: "Quantidade", numero: true },
            { campo: "notas", label: "Notas", area: true },
          ]}
        />
        <div className="grade">
          <Editavel tabela="characters" id={id} campo="eb" valor={dados.eb} label="Dinheiro (eb$)" numero travado={economiaTravada} />
          <Editavel tabela="characters" id={id} campo="municao_geral" valor={dados.municao_geral} label="Munição" />
          <Editavel tabela="characters" id={id} campo="habitacao" valor={dados.habitacao} label="Habitação" />
          <Editavel tabela="characters" id={id} campo="aluguel" valor={dados.aluguel} label="Aluguel" />
          <Editavel tabela="characters" id={id} campo="estilo_vida" valor={dados.estilo_vida} label="Estilo de vida" />
          <Editavel tabela="characters" id={id} campo="pe_total" valor={dados.pe_total} label="Pontos de experiência (DE)" numero />
          <Editavel tabela="characters" id={id} campo="pe_gasto" valor={dados.pe_gasto} label="Pontos de experiência (gastos)" numero />
          <Editavel tabela="characters" id={id} campo="reputacao" valor={dados.reputacao} label="Reputação" numero />
          <Editavel tabela="characters" id={id} campo="eventos_reputacao" valor={dados.eventos_reputacao} label="Eventos de reputação" area />
        </div>
      </Bloco>

      <Bloco titulo="Fluxovida">
        <div className="grade">
          {FLUXO.map(([campo, label]) => (
            <Editavel key={campo} tabela="characters" id={id} campo={campo} valor={dados[campo]} label={label} area />
          ))}
          <Editavel tabela="characters" id={id} campo="fluxo_papel" valor={dados.fluxo_papel} label="Fluxovida específico do papel" area />
        </div>

        <h3 className="subtitulo">Amigos</h3>
        <Lista
          tabela="relacoes"
          characterId={id}
          inicial={relacoesDo("amigo")}
          rotulo="amigo"
          extra={{ tipo: "amigo", nome: "Novo amigo" }}
          colunas={[{ campo: "nome", label: "Nome" }]}
        />

        <h3 className="subtitulo">Amores trágicos</h3>
        <Lista
          tabela="relacoes"
          characterId={id}
          inicial={relacoesDo("amor_tragico")}
          rotulo="amor"
          extra={{ tipo: "amor_tragico", nome: "Novo amor" }}
          colunas={[{ campo: "nome", label: "Nome" }]}
        />

        <h3 className="subtitulo">Inimigos</h3>
        <Lista
          tabela="relacoes"
          characterId={id}
          inicial={relacoesDo("inimigo")}
          rotulo="inimigo"
          extra={{ tipo: "inimigo", nome: "Novo inimigo" }}
          colunas={[
            { campo: "nome", label: "Quem?" },
            { campo: "o_que_causou", label: "O que causou isso?", area: true },
            { campo: "como_confronta", label: "Como ele(a) pode te confrontar?", area: true },
            { campo: "o_que_vai_acontecer", label: "O que vai acontecer?", area: true },
          ]}
        />
      </Bloco>

      <Bloco titulo="Cyberware">
        {SLOTS.map(([slot, rotulo]) => (
          <details key={slot} className="slot">
            <summary>{rotulo}</summary>
            <Lista
              tabela="cyberware_slots"
              characterId={id}
              inicial={cyberDo(slot)}
              rotulo="item"
              extra={{ slot, item: "Novo item" }}
              colunas={[
                { campo: "item", label: "Item" },
                { campo: "dados", label: "Dados", area: true },
              ]}
            />
          </details>
        ))}
      </Bloco>
    </AtualizaCtx.Provider>
  );
}

function grave(d: Obj): boolean {
  return !!d.vitais_gravemente_ferido;
}

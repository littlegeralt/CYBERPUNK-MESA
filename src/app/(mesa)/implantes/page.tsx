import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ImplantesCliente } from "@/components/implantes/implantes-cliente";
import type { Catalogo, Instalado, Oferta, Personagem } from "@/lib/regras/implantes";

export default async function ImplantesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase
    .from("profiles")
    .select("papel_mesa")
    .eq("id", user.id)
    .single();
  const ehMestre = perfil?.papel_mesa === "mestre";

  const { data: config } = await supabase
    .from("config_mesa")
    .select("implantes_liberadas")
    .eq("id", 1)
    .maybeSingle();
  const liberadas = config?.implantes_liberadas === true;

  // Bloqueio no servidor: o player nem recebe o catálogo quando a aba está fechada
  if (!ehMestre && !liberadas) {
    return (
      <section className="painel">
        <h2>Implantes</h2>
        <p className="note">A aba Implantes está bloqueada pelo Mestre no momento.</p>
      </section>
    );
  }

  const [catalogo, personagens, ofertas, instalados, perfis] = await Promise.all([
    supabase
      .from("implant_catalog")
      .select("id, nome, categoria, descricao, custo_eb, custo_humanidade")
      .order("nome"),
    supabase
      .from("characters")
      .select("id, owner_id, nome, eb, humanidade, humanidade_max")
      .order("nome"),
    supabase
      .from("implant_offers")
      .select("id, character_id, catalogo_id, preco_eb, status")
      .order("liberado_em", { ascending: false }),
    supabase
      .from("character_implants")
      .select("id, character_id, nome, categoria, eb_pago, hum_perdida, detalhe_humanidade")
      .order("instalado_em", { ascending: false }),
    supabase.from("profiles").select("id, nome_exibicao"),
  ]);

  const nomePorPerfil = Object.fromEntries(
    (perfis.data ?? []).map((p) => [p.id as string, p.nome_exibicao as string])
  );

  const pers = (personagens.data ?? []) as Personagem[];
  const nomes: Record<string, string> = Object.fromEntries(
    pers.map((p) => [p.id, `${p.nome} (${nomePorPerfil[p.owner_id] ?? "jogador"})`])
  );

  return (
    <ImplantesCliente
      ehMestre={ehMestre}
      implantesLiberadas={liberadas}
      catalogo={(catalogo.data ?? []) as Catalogo[]}
      personagens={pers}
      ofertas={(ofertas.data ?? []) as Oferta[]}
      instalados={(instalados.data ?? []) as Instalado[]}
      nomes={nomes}
    />
  );
}

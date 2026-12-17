import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CombateCliente } from "@/components/combate/combate-cliente";

export default async function CombatePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [personagens, armas, armaduras, feridas, eventos] = await Promise.all([
    supabase
      .from("characters")
      .select("id, owner_id, nome, pv_atual, pv_max, salvacao_penalidade, falecido")
      .order("nome"),
    supabase
      .from("weapons")
      .select("id, character_id, nome, dano, municao, municao_max")
      .order("nome"),
    supabase
      .from("armors")
      .select("id, character_id, nome, pb, penalidade, regiao, equipada")
      .order("nome"),
    supabase
      .from("wounds")
      .select("id, character_id, descricao, efeito, curada, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("eventos_combate")
      .select("id, character_id, tipo, descricao, valor, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <CombateCliente
      personagens={personagens.data ?? []}
      armas={armas.data ?? []}
      armaduras={armaduras.data ?? []}
      feridas={feridas.data ?? []}
      eventos={eventos.data ?? []}
    />
  );
}

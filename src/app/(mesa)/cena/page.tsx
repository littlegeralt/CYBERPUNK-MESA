import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TurnosCliente } from "@/components/turnos/turnos-cliente";
import { MochilaCliente } from "@/components/mochila/mochila-cliente";
import type { Participante } from "@/lib/regras/cena";
import type { ItemMochila } from "@/lib/regras/mochila";

export default async function CenaPage() {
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

  // O RLS limita o que cada papel recebe: player vê só as próprias fichas e mochilas
  const [personagens, turnos, config, itens] = await Promise.all([
    supabase.from("characters").select("id, nome").order("nome"),
    supabase
      .from("turnos_cena")
      .select("id, character_id, nome, npc, iniciativa, agiu, created_at")
      .order("iniciativa", { ascending: false })
      .order("created_at", { ascending: true }),
    supabase.from("cena_config").select("rodada").eq("id", 1).maybeSingle(),
    supabase
      .from("itens_mochila")
      .select("id, character_id, nome, quantidade, observacao")
      .order("nome"),
  ]);

  return (
    <>
      <TurnosCliente
        ehMestre={ehMestre}
        participantes={(turnos.data ?? []) as Participante[]}
        personagens={personagens.data ?? []}
        rodada={config.data?.rodada ?? 1}
      />
      <MochilaCliente
        ehMestre={ehMestre}
        personagens={personagens.data ?? []}
        itens={(itens.data ?? []) as ItemMochila[]}
      />
    </>
  );
}

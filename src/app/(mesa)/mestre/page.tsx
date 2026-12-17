import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PainelMestre } from "@/components/mesa/painel-mestre";
import type { FichaResumo } from "@/lib/regras/mesa";

export default async function MestrePage() {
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

  if (perfil?.papel_mesa !== "mestre") redirect("/ficha");

  const [{ data: fichas }, { data: rolagens }] = await Promise.all([
    supabase.rpc("resumo_mesa"),
    supabase
      .from("rolagens")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <PainelMestre
      fichasIniciais={(fichas ?? []) as FichaResumo[]}
      rolagensIniciais={rolagens ?? []}
    />
  );
}

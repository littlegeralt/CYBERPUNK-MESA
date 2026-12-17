import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import FichaCliente from "@/components/ficha/ficha-cliente";

export default async function FichaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) notFound();

  // O RLS decide o que aparece: o dono vê a própria ficha e o Mestre vê todas
  const { data: ficha } = await supabase
    .from("characters")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (!ficha) notFound();

  const { data: perfil } = await supabase
    .from("profiles")
    .select("papel_mesa")
    .eq("id", user.id)
    .single();

  const [skills, weapons, armors, equipamentos, relacoes, implantes, rolagens] =
    await Promise.all([
      supabase.from("skills").select("*").eq("character_id", id).order("nome"),
      supabase.from("weapons").select("*").eq("character_id", id).order("ordem"),
      supabase.from("armors").select("*").eq("character_id", id).order("ordem"),
      supabase.from("equipamentos").select("*").eq("character_id", id).order("ordem"),
      supabase.from("relacoes").select("*").eq("character_id", id).order("ordem"),
      supabase
        .from("character_implants")
        .select("id, character_id, nome, categoria, localizacao, dados, eb_pago, hum_perdida, detalhe_humanidade")
        .eq("character_id", id)
        .order("instalado_em", { ascending: true }),
      supabase
        .from("rolagens")
        .select("*")
        .eq("character_id", id)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);

  return (
    <FichaCliente
      ficha={ficha}
      skills={skills.data ?? []}
      weapons={weapons.data ?? []}
      armors={armors.data ?? []}
      equipamentos={equipamentos.data ?? []}
      relacoes={relacoes.data ?? []}
      implantes={implantes.data ?? []}
      rolagens={rolagens.data ?? []}
      ehMestre={perfil?.papel_mesa === "mestre"}
    />
  );
}

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function MinhaFichaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: existente } = await supabase
    .from("characters")
    .select("id")
    .eq("owner_id", user.id)
    .maybeSingle();

  let id = existente?.id as string | undefined;

  if (!id) {
    const { data, error } = await supabase
      .from("characters")
      .insert({ owner_id: user.id })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    id = data.id as string;
  }

  redirect(`/ficha/${id}`);
}

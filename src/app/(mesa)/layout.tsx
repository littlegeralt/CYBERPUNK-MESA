import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function InicioPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: perfil } = await supabase
    .from("profiles")
    .select("nome_exibicao, papel_mesa")
    .eq("id", user?.id ?? "")
    .single();

  const { data: config } = await supabase
    .from("config_mesa")
    .select("implantes_liberadas")
    .eq("id", 1)
    .maybeSingle();

  const ehMestre = perfil?.papel_mesa === "mestre";
  const mostrarImplantes = ehMestre || config?.implantes_liberadas === true;

  return (
    <>
      <section className="painel">
        <h2>Mesa de Cyberpunk RED</h2>
        <p>
          Olá, {perfil?.nome_exibicao ?? "jogador"}. Use a barra inferior para
          navegar pela mesa.
        </p>
      </section>

      <section className="painel">
        <h2>Atalhos</h2>
        <div className="grade">
          <Link className="btn" href="/ficha">Minha ficha</Link>
          <Link className="btn btn-secundario" href="/cena">Cena e mochila</Link>
          {mostrarImplantes && (
            <Link className="btn btn-secundario" href="/implantes">Implantes</Link>
          )}
          {ehMestre && (
            <Link className="btn btn-secundario" href="/mestre">Painel do Mestre</Link>
          )}
        </div>
      </section>

      <section className="painel">
        <h2>Lembrete</h2>
        <p className="note">
          Atributos e perícias são definidos pelo Mestre. Você pode usar os
          botões Rolar para testar, e cada rolagem aparece no log da mesa.
        </p>
      </section>
    </>
  );
}

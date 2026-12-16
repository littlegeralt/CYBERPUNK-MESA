import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/logout-button";

export default async function MesaLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: perfil } = await supabase
    .from("profiles")
    .select("nome_exibicao, papel_mesa")
    .eq("id", user.id)
    .single();

  return (
    <div className="shell">
      <header className="topo">
        <div>
          <span className="nome">{perfil?.nome_exibicao ?? "Sem perfil"}</span>
          <span className="papel">{perfil?.papel_mesa === "mestre" ? "Mestre" : "Player"}</span>
        </div>
        <LogoutButton />
      </header>

      <main className="conteudo">{children}</main>

      <nav className="navegacao" aria-label="Navegação principal">
        <Link href="/" className="btn">
          Início
        </Link>
        <button className="btn btn-secundario" type="button" disabled>
          Ficha (Etapa 3)
        </button>
      </nav>
    </div>
  );
}

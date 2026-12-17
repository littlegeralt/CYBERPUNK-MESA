import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "@/components/logout-button";
import { NavLink } from "@/components/nav-link";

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

  const ehMestre = perfil?.papel_mesa === "mestre";

  return (
    <div className="shell">
      <header className="topo">
        <div>
          <span className="nome">{perfil?.nome_exibicao ?? "Sem perfil"}</span>
          <span className="papel">{ehMestre ? "Mestre" : "Player"}</span>
        </div>
        <LogoutButton />
      </header>

      <main className="conteudo">{children}</main>

      <nav
        className="navegacao"
        aria-label="Navegação principal"
        style={{ gridTemplateColumns: `repeat(${ehMestre ? 5 : 4}, 1fr)` }}
      >
        <NavLink href="/">Início</NavLink>
        <NavLink href="/ficha">Ficha</NavLink>
        <NavLink href="/implantes">Implantes</NavLink>
        <NavLink href="/cena">Cena</NavLink>
        {ehMestre && <NavLink href="/mestre">Mestre</NavLink>}
      </nav>
    </div>
  );
}

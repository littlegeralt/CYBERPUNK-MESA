"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const DOMINIO = "mesa.local";

export default function LoginPage() {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  function montarEmail(entrada: string) {
    const limpo = entrada.trim().toLowerCase();
    return limpo.includes("@") ? limpo : `${limpo}@${DOMINIO}`;
  }

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);

    const usuarioLimpo = usuario.trim().toLowerCase();
    if (!usuarioLimpo || !senha) {
      setErro("Preencha usuário e senha.");
      return;
    }

    setCarregando(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: montarEmail(usuarioLimpo),
      password: senha,
    });

    if (error) {
      setErro("Usuário ou senha inválidos.");
      setCarregando(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <main className="login">
      <h1>Cyberpunk RED</h1>
      <p className="sub">Entre com seu usuário da mesa.</p>

      {erro && <div className="erro" role="alert">{erro}</div>}

      <form onSubmit={entrar} noValidate>
        <div className="campo">
          <label htmlFor="usuario">Usuário</label>
          <input
            id="usuario"
            name="usuario"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            placeholder="ex: mestre"
          />
          <span className="dominio">Será entrado como usuario@{DOMINIO}</span>
        </div>

        <div className="campo">
          <label htmlFor="senha">Senha</label>
          <input
            id="senha"
            name="senha"
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
          />
        </div>

        <button className="btn" type="submit" disabled={carregando}>
          {carregando ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </main>
  );
}

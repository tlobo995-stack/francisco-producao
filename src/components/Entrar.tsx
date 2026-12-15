"use client";

import { useState } from "react";
import { Cabecalho } from "@/components/Cabecalho";
import { Icone } from "@/components/Icone";

export function Entrar() {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setErro("");
    try {
      const res = await fetch("/api/entrar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ senha }),
      });
      const data = (await res.json().catch(() => ({}))) as { erro?: string };
      if (!res.ok) {
        setErro(data.erro || "Não entrou.");
        setOcupado(false);
        return;
      }
      location.reload();
    } catch {
      setErro("Sem conexão. Tente de novo.");
      setOcupado(false);
    }
  }

  return (
    <main className="app">
      <Cabecalho sub="Senha da equipe" />
      <form onSubmit={enviar} className="card entrada">
        <p className="entrada-icone"><Icone nome="entrar" /></p>
        <p className="ajuda">A equipe digita a senha uma vez. Este aparelho lembra.</p>
        <label className="campo">
          Senha da equipe
          <input
            type="password"
            autoComplete="current-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            required
          />
        </label>
        {erro ? <p className="aviso erro">{erro}</p> : null}
        <button className="btn" type="submit" disabled={ocupado}>
          {ocupado ? "Entrando…" : "Entrar"}
        </button>
      </form>
    </main>
  );
}

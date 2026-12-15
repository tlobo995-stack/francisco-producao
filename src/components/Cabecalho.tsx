"use client";

import { Icone } from "@/components/Icone";

export function Cabecalho({
  sub,
  onVoltar,
}: {
  sub?: string;
  onVoltar?: () => void;
}) {
  return (
    <header className="cabeca">
      {onVoltar ? (
        <button className="voltar" type="button" onClick={onVoltar}>
          <Icone nome="voltar" />
          Voltar
        </button>
      ) : null}
      <div className="cabeca-texto">
        <h1>Produção · Pizzaria Francisco</h1>
        {sub ? <p className="sub">{sub}</p> : null}
      </div>
    </header>
  );
}

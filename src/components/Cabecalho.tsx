"use client";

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
          Voltar
        </button>
      ) : null}
      <div className="marca-bola" aria-hidden="true">
        F
      </div>
      <div>
        <p className="olho">Pizzaria Francisco</p>
        <h1>Produção</h1>
        {sub ? <p className="sub">{sub}</p> : null}
      </div>
    </header>
  );
}

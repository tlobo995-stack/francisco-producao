"use client";

import { useMemo, useState } from "react";
import { dataLonga } from "@/lib/dates";
import { fmt, parseQuantidade } from "@/lib/format";
import type { Item, Pessoa } from "@/lib/types";
import { expandirComida } from "@/lib/yield";

export function PerdaPizzas({
  itens,
  pessoas,
  dataInicial,
  hoje,
  ocupado,
  onVoltar,
  onSave,
}: {
  itens: Item[];
  pessoas: Pessoa[];
  dataInicial: string;
  hoje: string;
  ocupado: boolean;
  onVoltar: () => void;
  onSave: (body: Record<string, unknown>) => void;
}) {
  const [data, setData] = useState(dataInicial);
  const [qtd, setQtd] = useState<Record<string, string>>({});
  const [etapa, setEtapa] = useState<"marca" | "motivo">("marca");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState("");
  const ativos = pessoas.filter((p) => p.active);
  const [pessoa, setPessoa] = useState(ativos.length === 1 ? ativos[0].name : "");
  const casa = itens.filter((i) => i.kind === "pizza");
  const pequenas = itens.filter((i) => i.kind === "pizza25");

  const marcadas = useMemo(() => {
    return itens
      .map((item) => ({ item, n: parseQuantidade(qtd[item.id] ?? "", "UN") }))
      .filter((linha): linha is { item: Item; n: number } => linha.n != null);
  }, [itens, qtd]);

  function mudar(id: string, delta: number) {
    const atual = parseQuantidade(qtd[id] ?? "", "UN") ?? 0;
    const prox = Math.max(0, atual + delta);
    setQtd((antes) => ({ ...antes, [id]: prox === 0 ? "" : String(prox) }));
  }

  function seguir() {
    if (marcadas.length === 0) {
      setErro("Marque pelo menos uma pizza e a quantidade.");
      return;
    }
    setErro("");
    setEtapa("motivo");
  }

  function salvar() {
    if (!pessoa) {
      setErro("Escolha quem está lançando.");
      return;
    }
    if (motivo.trim().length < 3) {
      setErro("Escreva o motivo da avaria.");
      return;
    }
    setErro("");
    onSave({
      data,
      pessoa,
      motivo: motivo.trim(),
      itens: marcadas.map((linha) => ({ itemId: linha.item.id, qty: String(linha.n) })),
    });
  }

  function linha(item: Item) {
    const n = parseQuantidade(qtd[item.id] ?? "", "UN") ?? 0;
    return (
      <div key={item.id} className="item linha">
        <strong>{item.kind === "pizza25" ? item.shortLabel : item.pretty}</strong>
        <div className="passo">
          <button type="button" onClick={() => mudar(item.id, -1)} aria-label="Menos">−</button>
          <span>{n}</span>
          <button type="button" onClick={() => mudar(item.id, 1)} aria-label="Mais">+</button>
        </div>
      </div>
    );
  }

  if (etapa === "motivo") {
    return (
      <div>
        <h2 className="secao">Motivo da avaria</h2>
        <p className="ajuda">Vale para todas as pizzas marcadas. A da casa baixa só a comida da ficha, sem caixa, bobina, adesivo e sachê.</p>
        <label className="campo">
          Data
          <input type="date" max={hoje} value={data} onChange={(e) => setData(e.target.value)} />
          <span className="ajuda">{data ? dataLonga(data) : ""}</span>
        </label>
        <p className="campo">Quem está lançando</p>
        <div className="chips" style={{ marginBottom: 14 }}>
          {ativos.map((p) => (
            <button key={p.id} type="button" className="chip" aria-pressed={pessoa === p.name} onClick={() => setPessoa(p.name)}>
              {p.name}
            </button>
          ))}
        </div>
        <ul className="lista">
          {marcadas.map((linhaMarcada) => {
            const comidas = linhaMarcada.item.kind === "pizza" ? expandirComida(linhaMarcada.item.foods, linhaMarcada.n) : [];
            return (
              <li key={linhaMarcada.item.id} className="card">
                <strong>{linhaMarcada.item.pretty}: {linhaMarcada.n} un</strong>
                {linhaMarcada.item.kind === "pizza25" ? <p className="ajuda">Baixa {linhaMarcada.n} UN da pizza pronta.</p> : null}
                {comidas.length > 0 ? (
                  <p className="ajuda">{comidas.map((f) => `${f.pretty} ${fmt(f.qty, f.unit)} ${f.unit}`).join(" · ")}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <label className="campo">
          Motivo
          <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} placeholder="O que aconteceu" />
        </label>
        {erro ? <p className="aviso erro">{erro}</p> : null}
        <div className="grade">
          <button className="btn" type="button" disabled={ocupado} onClick={salvar}>
            {ocupado ? "Salvando…" : "Salvar todas"}
          </button>
          <button className="btn secundario" type="button" onClick={() => setEtapa("marca")}>Voltar</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="ajuda">Marque a quantidade de cada sabor. O motivo vem no próximo passo e vale para todas.</p>
      {pequenas.length > 0 ? <h2 className="grupo">Pizzas 25 cm<small>Baixa a pizza pronta, em unidades</small></h2> : null}
      <div className="lista">{pequenas.map(linha)}</div>
      {casa.length > 0 ? <h2 className="grupo">Pizzas da casa<small>Baixa só a comida da ficha</small></h2> : null}
      <div className="lista">{casa.map(linha)}</div>
      {erro ? <p className="aviso erro">{erro}</p> : null}
      <div className="grade" style={{ marginTop: 16 }}>
        <button className="btn" type="button" onClick={seguir}>Continuar</button>
        <button className="btn secundario" type="button" onClick={onVoltar}>Voltar</button>
      </div>
    </div>
  );
}

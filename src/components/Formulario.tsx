"use client";

import { useMemo, useState } from "react";
import { dataLonga } from "@/lib/dates";
import { campo, fmt, parseQuantidade } from "@/lib/format";
import type { Item, Pessoa, Registro } from "@/lib/types";
import { expandirComida, limiteReceitas, receitas, rendimento, textoDesvio } from "@/lib/yield";

export function Formulario({
  modo,
  item,
  registro,
  dataInicial,
  hoje,
  pessoas,
  ocupado,
  onVoltar,
  onSave,
}: {
  modo: "producao" | "perda" | "contagem";
  item: Item;
  registro: Registro | null;
  dataInicial: string;
  hoje: string;
  pessoas: Pessoa[];
  ocupado: boolean;
  onVoltar: () => void;
  onSave: (body: Record<string, unknown>) => void;
}) {
  const [data, setData] = useState(registro?.eventDate ?? dataInicial);
  const ativosIniciais = pessoas.filter((p) => p.active);
  const [pessoa, setPessoa] = useState(
    registro?.personName ?? (ativosIniciais.length === 1 ? ativosIniciais[0].name : ""),
  );
  const [bruto, setBruto] = useState(campo(registro?.grossQty, registro?.grossUnit ?? item.principalUnit ?? "KG"));
  const [qty, setQty] = useState(campo(registro?.qty, registro?.unit ?? item.unit));
  const [motivo, setMotivo] = useState(registro?.reason ?? "");
  const [erro, setErro] = useState("");
  const producaoPeso = modo === "producao" && item.kind === "benef";
  const unidadeBruto = item.principalUnit === "UN" ? "UN" : item.principalUnit === "L" ? "L" : "KG";
  const ativos = pessoas.filter((p) => p.active);

  const previa = useMemo(() => {
    if (!producaoPeso || item.principalQty == null || item.yieldQty == null) return null;
    const b = parseQuantidade(bruto, unidadeBruto);
    const l = parseQuantidade(qty, item.unit);
    if (b == null || l == null) return null;
    const conta = rendimento(b, l, item.principalQty, item.yieldQty);
    const usadas = receitas(b, l, item.principalQty, item.yieldQty);
    const limite = item.batchRecipes ?? limiteReceitas(item.principalQty, item.kind) ?? 0;
    return { ...conta, usadas, limite, lote: usadas > limite + 1e-9 };
  }, [producaoPeso, item, bruto, qty, unidadeBruto]);

  const comidas = useMemo(() => {
    if (modo !== "perda" || item.kind !== "pizza") return [];
    const n = parseQuantidade(qty, "UN");
    if (n == null) return [];
    return expandirComida(item.foods, n);
  }, [modo, item, qty]);
  const unidadesProntas = modo === "perda" && item.kind === "pizza25" ? parseQuantidade(qty, "UN") : null;

  function salvar() {
    if (!pessoa) {
      setErro("Escolha quem está lançando.");
      return;
    }
    if (producaoPeso && parseQuantidade(bruto, unidadeBruto) == null) {
      setErro("Informe o peso bruto.");
      return;
    }
    if (parseQuantidade(qty, item.unit) == null) {
      setErro(item.unit === "UN" ? "A quantidade em UN é um número inteiro." : "Informe a quantidade. Pode usar vírgula.");
      return;
    }
    if (modo === "perda" && motivo.trim().length < 3) {
      setErro("Escreva o motivo da perda.");
      return;
    }
    setErro("");
    onSave({
      itemId: item.id,
      data,
      pessoa,
      bruto: producaoPeso ? bruto : undefined,
      qty,
      motivo: modo === "perda" ? motivo.trim() : undefined,
    });
  }

  const tituloQty = producaoPeso ? "Peso limpo" : "Quantidade";

  return (
    <div>
      <h2 className="secao">{item.pretty}</h2>
      {item.chain ? <p className="ficha">Etapa {item.chainStep} · {item.chainLabel}</p> : null}
      {item.fichaDate ? <p className="ficha">{item.fichaDate}</p> : null}
      {producaoPeso && item.principalQty != null && item.yieldQty != null ? (
        <p className="ficha">
          Ficha: {fmt(item.principalQty)} {unidadeBruto} de {item.principalPretty || item.principalName} rende {fmt(item.yieldQty, item.unit)} {item.unit}.
        </p>
      ) : null}
      {item.othersText ? <p className="ficha">Na ficha também: {item.othersText}.</p> : null}

      <label className="campo">
        Data
        <input type="date" max={hoje} value={data} onChange={(e) => setData(e.target.value)} required />
        <span className="ajuda">{data ? dataLonga(data) : ""}{data && data < hoje ? " · data passada" : ""}</span>
      </label>
      <p className="ajuda">A hora entra sozinha, no horário de Belém.</p>

      <p className="campo">Quem está lançando</p>
      <div className="chips" style={{ marginBottom: 14 }}>
        {ativos.map((p) => (
          <button key={p.id} type="button" className="chip" aria-pressed={pessoa === p.name} onClick={() => setPessoa(p.name)}>
            {p.name}
          </button>
        ))}
      </div>

      {producaoPeso ? (
        <label className="campo">
          Peso bruto
          <input inputMode={unidadeBruto === "UN" ? "numeric" : "decimal"} value={bruto} onChange={(e) => setBruto(e.target.value)} placeholder="0" autoComplete="off" />
          <span className="ajuda">Unidade fixa: {unidadeBruto}</span>
        </label>
      ) : null}

      <label className="campo">
        {tituloQty}
        <input inputMode={item.unit === "UN" ? "numeric" : "decimal"} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" autoComplete="off" />
        <span className="ajuda">Unidade fixa: {item.unit}</span>
      </label>

      {modo === "perda" ? (
        <label className="campo">
          Motivo
          <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={300} placeholder="O que aconteceu" />
        </label>
      ) : null}

      {previa ? (
        <div className={previa.alerta ? "aviso fora" : "aviso ok"}>
          {previa.alerta
            ? `Fora da ficha (${textoDesvio(previa.desvio)}). Esperado ${fmt(previa.esperado, item.unit)} ${item.unit}. Dá para salvar mesmo assim.`
            : `Rendimento ${textoDesvio(previa.desvio)}. Esperado ${fmt(previa.esperado, item.unit)} ${item.unit}.`}
          {previa.lote ? ` Lote grande: cerca de ${fmt(previa.usadas)} receitas. Ao salvar, confirme se digitou certo.` : ""}
        </div>
      ) : null}

      {unidadesProntas != null ? (
        <div className="card">
          <strong>Baixa a pizza pronta, sem os ingredientes</strong>
          <p>{item.pretty}: {fmt(unidadesProntas, "UN")} UN</p>
          <p className="ajuda">Cada unidade lançada baixa 1 UN da pizza 25 cm deste sabor.</p>
        </div>
      ) : null}

      {comidas.length > 0 ? (
        <div className="card">
          <strong>Baixa só a comida, sem embalagem</strong>
          <ul>
            {comidas.map((f) => (
              <li key={f.name}>{f.pretty}: {fmt(f.qty, f.unit)} {f.unit}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {erro ? <p className="aviso erro">{erro}</p> : null}
      <div className="grade">
        <button className="btn" type="button" disabled={ocupado} onClick={salvar}>
          {ocupado ? "Salvando…" : registro ? "Salvar alterações" : "Salvar"}
        </button>
        <button className="btn secundario" type="button" onClick={onVoltar}>Voltar</button>
      </div>
    </div>
  );
}

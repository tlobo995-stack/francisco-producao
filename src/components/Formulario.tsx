"use client";

import { useMemo, useState } from "react";
import { dataLonga } from "@/lib/dates";
import { campo, fmt, parseQuantidade } from "@/lib/format";
import type { Item, Pessoa, Registro } from "@/lib/types";
import { modoProducao } from "@/lib/producao";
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
  const ficha = modo === "producao" ? modoProducao(item) : null;
  const pedeEntrada = ficha != null && ficha.tipo !== "quantidade";
  const ativos = pessoas.filter((p) => p.active);

  const previa = useMemo(() => {
    if (!ficha || ficha.tipo === "quantidade" || item.principalQty == null || item.yieldQty == null) return null;
    const b = parseQuantidade(bruto, "KG");
    const l = parseQuantidade(qty, item.unit);
    if (b == null || l == null) return null;
    const base = ficha.tipo === "receitas" ? 1 : item.principalQty;
    const conta = rendimento(b, l, base, item.yieldQty);
    const usadas = receitas(b, l, base, item.yieldQty);
    const limite = item.batchRecipes ?? limiteReceitas(item.principalQty, item.kind) ?? 0;
    return { ...conta, usadas, limite, lote: usadas > limite + 1e-9 };
  }, [ficha, item, bruto, qty]);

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
    if (pedeEntrada && parseQuantidade(bruto, "KG") == null) {
      setErro(ficha?.tipo === "receitas" ? "Informe quantas receitas." : "Informe o peso em kg. Pode usar vírgula.");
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
      bruto: pedeEntrada ? bruto : undefined,
      qty,
      motivo: modo === "perda" ? motivo.trim() : undefined,
    });
  }

  const tituloQty = ficha && ficha.tipo !== "quantidade" ? ficha.saida : "Quantidade";

  return (
    <div>
      <h2 className="secao">{item.pretty}</h2>
      {item.chain ? <p className="ficha">Etapa {item.chainStep} · {item.chainLabel}</p> : null}
      {item.fichaDate ? <p className="ficha">{item.fichaDate}</p> : null}
      {ficha?.ficha ? <p className="ficha">{ficha.ficha}</p> : null}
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

      {pedeEntrada && ficha ? (
        <label className="campo">
          {ficha.entrada}
          <input inputMode="decimal" value={bruto} onChange={(e) => setBruto(e.target.value)} placeholder="0" autoComplete="off" />
          <span className="ajuda">{ficha.tipo === "receitas" ? "Pode usar vírgula." : "Em kg, não em gramas. Pode usar vírgula."}</span>
        </label>
      ) : null}

      <label className="campo">
        {tituloQty}
        <input inputMode={item.unit === "UN" ? "numeric" : "decimal"} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" autoComplete="off" />
        <span className="ajuda">
          {item.unit === "UN" ? "Em unidades, número inteiro." : "Em kg, não em gramas. Pode usar vírgula."}
        </span>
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

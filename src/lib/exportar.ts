import { fmt } from "./format";
import { fraseProducao } from "./producao";
import type { Registro } from "./types";

export type Linha = {
  data: string;
  hora: string;
  tipo: string;
  item: string;
  saiposId: string;
  qty: number;
  unit: string;
  pessoa: string;
  status: string;
  motivo: string;
  detalhe: string;
};

export function tipoRotulo(r: { kind: string; lossKind: string | null }): string {
  if (r.kind === "contagem") return "Contagem";
  if (r.kind === "perda" && r.lossKind === "pizza") return "Avaria";
  if (r.kind === "perda") return "Perda";
  return "Produção";
}

function statusTexto(s: string): string {
  return s === "lancado" ? "Lançado no Saipos" : "Pendente de lançar";
}

export function linhasDoDia(regs: Registro[], escopo: "pendente" | "tudo"): Linha[] {
  const linhas: Linha[] = [];
  const lista = [...regs].sort((a, b) => a.eventTime.localeCompare(b.eventTime) || a.itemName.localeCompare(b.itemName, "pt-BR"));
  for (const r of lista) {
    if (escopo === "pendente" && r.status !== "pendente") continue;
    if (r.kind === "perda" && r.lossKind === "pizza" && r.breakdown && r.breakdown.length > 0) {
      const pronta =
        r.breakdown.length === 1 &&
        r.breakdown[0].unit === "UN" &&
        r.breakdown[0].saiposId != null &&
        r.breakdown[0].saiposId !== "" &&
        r.breakdown[0].saiposId === r.saiposId;
      if (pronta) {
        linhas.push({
          data: r.eventDate,
          hora: r.eventTime,
          tipo: "Avaria",
          item: r.itemName,
          saiposId: r.saiposId ?? "",
          qty: r.qty,
          unit: "UN",
          pessoa: r.personName,
          status: statusTexto(r.status),
          motivo: r.reason ?? "",
          detalhe: "pizza pronta 25 cm · sem ingredientes",
        });
        continue;
      }
      for (const f of r.breakdown) {
        linhas.push({
          data: r.eventDate,
          hora: r.eventTime,
          tipo: "Perda",
          item: f.pretty || f.name,
          saiposId: f.saiposId ?? "",
          qty: f.qty,
          unit: f.unit,
          pessoa: r.personName,
          status: statusTexto(r.status),
          motivo: r.reason ?? "",
          detalhe: `${r.itemName} × ${fmt(r.qty, "UN")} UN · só a comida`,
        });
      }
      continue;
    }
    const detalhe =
      r.kind === "producao"
        ? fraseProducao(r)
        : r.grossQty != null
          ? `Peso bruto ${fmt(r.grossQty)} ${r.grossUnit ?? ""} · peso limpo ${fmt(r.qty, r.unit)} ${r.unit}`
          : "";
    linhas.push({
      data: r.eventDate,
      hora: r.eventTime,
      tipo: tipoRotulo(r),
      item: r.itemName,
      saiposId: r.saiposId ?? "",
      qty: r.qty,
      unit: r.unit,
      pessoa: r.personName,
      status: statusTexto(r.status),
      motivo: r.reason ?? "",
      detalhe,
    });
  }
  return linhas;
}

function celula(v: string): string {
  let s = v.replace(/"/g, '""');
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s}"`;
}

export function paraCsv(linhas: Linha[]): string {
  const head = ["Data", "Hora", "Tipo", "Item", "ID Saipos", "Quantidade", "Unidade", "Responsável", "Status", "Motivo", "Detalhe"];
  const body = linhas.map((l) =>
    [l.data, l.hora, l.tipo, l.item, l.saiposId, fmt(l.qty, l.unit), l.unit, l.pessoa, l.status, l.motivo, l.detalhe]
      .map(celula)
      .join(";"),
  );
  return `\uFEFF${head.map(celula).join(";")}\n${body.join("\n")}\n`;
}

export function paraTexto(data: string, linhas: Linha[], escopo: "pendente" | "tudo"): string {
  const titulo =
    escopo === "pendente"
      ? `${data.split("-").reverse().join("/")} · o que falta lançar no Saipos`
      : `${data.split("-").reverse().join("/")} · dia inteiro`;
  if (linhas.length === 0) {
    return `Francisco · Produção\n${titulo}\n\nNada pendente neste dia.\n`;
  }
  const rows = linhas.map((l) => {
    if (l.tipo === "Produção" && l.detalhe) {
      const id = l.saiposId ? ` · ID ${l.saiposId}` : "";
      return `${l.detalhe}${id} · ${l.pessoa}`;
    }
    const id = l.saiposId ? `ID ${l.saiposId}` : "sem ID";
    const extra = [l.detalhe, l.motivo].filter(Boolean).join(" · ");
    const fim = extra ? ` · ${extra}` : "";
    return `${l.data.split("-").reverse().join("/")} ${l.hora} · ${l.item} · ${id} · ${fmt(l.qty, l.unit)} ${l.unit} · ${l.pessoa}${fim}`;
  });
  return `Francisco · Produção\n${titulo}\n\n${rows.join("\n")}\n`;
}

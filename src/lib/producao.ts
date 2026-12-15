import type { Item } from "./types";

export type ModoProducao =
  | {
      tipo: "farinha" | "peso" | "receitas";
      entrada: string;
      saida: string;
      unidadeEntrada: "KG" | "REC";
      unidadeSaida: "KG" | "UN";
      ficha: string;
    }
  | {
      tipo: "quantidade";
      entrada: null;
      saida: string;
      unidadeEntrada: null;
      unidadeSaida: "KG" | "UN";
      ficha: null;
    };

function sem(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

function rotulosPeso(item: Item): { entrada: string; saida: string } {
  const cadeia = sem(item.chain ?? "");
  const passo = item.chainStep;
  if (cadeia === "file" && passo === 1) return { entrada: "Mignon cru", saida: "Filé limpo" };
  if (cadeia === "file" && passo === 2) return { entrada: "Filé limpo usado", saida: "Filé pronto" };
  if (cadeia === "camarao" && passo === 1) return { entrada: "Peso bruto", saida: "Peso limpo" };
  if (cadeia === "camarao" && passo === 2) return { entrada: "Camarão limpo usado", saida: "Camarão pronto" };
  if (cadeia === "frango" && passo === 1) return { entrada: "Peito cru", saida: "Frango limpo" };
  if (cadeia === "frango" && passo === 2) return { entrada: "Frango limpo usado", saida: "Frango desfiado" };
  return {
    entrada: item.principalPretty || "Peso usado",
    saida: item.pretty.replace(/\s+Francisco.*$/i, ""),
  };
}

export function modoProducao(item: Item): ModoProducao {
  const saida = item.unit === "UN" ? "UN" : "KG";
  if (item.kind !== "benef" || item.principalQty == null || item.yieldQty == null) {
    return {
      tipo: "quantidade",
      entrada: null,
      saida: "Quantidade",
      unidadeEntrada: null,
      unidadeSaida: saida,
      ficha: null,
    };
  }
  const nome = sem(`${item.pretty} ${item.name}`);
  if (item.unit === "UN" && nome.includes("massa")) {
    return {
      tipo: "farinha",
      entrada: "Farinha usada",
      saida: "Unidades que saíram",
      unidadeEntrada: "KG",
      unidadeSaida: "UN",
      ficha: `Na ficha, ${fmtFicha(item.principalQty)} kg de farinha rendem ${fmtFicha(item.yieldQty)} unidades.`,
    };
  }
  if (item.chain) {
    const rotulo = rotulosPeso(item);
    const un = item.principalUnit === "L" ? "L" : "kg";
    return {
      tipo: "peso",
      entrada: rotulo.entrada,
      saida: rotulo.saida,
      unidadeEntrada: "KG",
      unidadeSaida: "KG",
      ficha: `Na ficha, ${fmtFicha(item.principalQty)} ${un} rendem ${fmtFicha(item.yieldQty)} kg.`,
    };
  }
  return {
    tipo: "receitas",
    entrada: "Quantas receitas",
    saida: "Quanto deu",
    unidadeEntrada: "REC",
    unidadeSaida: "KG",
    ficha: `Na ficha, 1 receita rende ${fmtFicha(item.yieldQty)} kg.`,
  };
}

function fmtFicha(n: number): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
}

export function nomeWhatsApp(pretty: string): string {
  const n = sem(pretty);
  if (n.includes("massa") && n.includes("250")) return "Massa 250 g";
  if (n.includes("massa")) return "Massa pizza";
  if (n.includes("molho de tomate")) return "Molho de tomate";
  if (n.includes("file limpo")) return "Filé limpo";
  if (n.includes("file pronto")) return "Filé pronto";
  if (n.includes("frango limpo")) return "Frango limpo";
  if (n.includes("desfiado")) return "Frango desfiado";
  if (n.includes("camarao") && n.includes("limpo")) return "Camarão limpo";
  if (n.includes("camarao") && n.includes("pronto")) return "Camarão pronto";
  if (n.includes("ricota")) return "Creme de ricota";
  if (n.includes("mel picante")) return "Mel picante";
  if (n.includes("ragout") || n.includes("linguica")) return "Ragout";
  if (n.includes("abobrinha")) return "Abobrinha assada";
  if (n.includes("cebola")) return "Cebola caramelizada";
  return pretty.replace(/\s+francisco\b.*/i, "").trim();
}

export function fraseProducao(r: {
  itemName: string;
  qty: number;
  unit: string;
  grossQty: number | null;
  grossUnit: string | null;
}): string {
  const nome = nomeWhatsApp(r.itemName);
  const kg = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
  const un = (n: number) => Math.round(n).toLocaleString("pt-BR");
  if (r.grossUnit === "REC" && r.grossQty != null) {
    const palavra = Math.abs(r.grossQty - 1) < 1e-9 ? "receita" : "receitas";
    return `${nome}: ${kg(r.grossQty)} ${palavra}, ${kg(r.qty)} kg`;
  }
  if (r.unit === "UN" && r.grossQty != null) {
    return `${nome}: ${kg(r.grossQty)} kg farinha, ${un(r.qty)} un`;
  }
  if (r.grossQty != null) {
    return `${nome}: ${kg(r.grossQty)} kg, ${kg(r.qty)} kg`;
  }
  return `${nome}: ${r.unit === "UN" ? un(r.qty) : kg(r.qty)} ${r.unit.toLowerCase()}`;
}

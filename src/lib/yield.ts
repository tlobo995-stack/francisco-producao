import type { Comida } from "./types";

export function rendimento(bruto: number, limpo: number, principalQty: number, yieldQty: number) {
  const esperado = bruto * (yieldQty / principalQty);
  const desvio = esperado === 0 ? 0 : (limpo - esperado) / esperado;
  const alerta = Math.abs(desvio) > 0.1 + 1e-6;
  return {
    esperado: Math.round(esperado * 10000) / 10000,
    desvio: Math.round(desvio * 100000) / 100000,
    alerta,
  };
}

export function receitas(bruto: number, limpo: number, principalQty: number, yieldQty: number): number {
  const pelaEntrada = principalQty > 0 ? bruto / principalQty : 0;
  const pelaSaida = yieldQty > 0 ? limpo / yieldQty : 0;
  return Math.max(pelaEntrada, pelaSaida);
}

export function limiteReceitas(principalQty: number | null, kind: string): number | null {
  if (kind === "pizza25") return 80;
  if (kind === "pizza") return 40;
  if (kind === "insumo" || principalQty == null) return null;
  if (principalQty >= 10) return 6;
  if (principalQty >= 2) return 16;
  return 20;
}

export function textoDesvio(desvio: number): string {
  if (Math.abs(desvio) < 0.0005) return "igual à ficha";
  const n = Math.abs(desvio * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return desvio > 0 ? `${n}% acima da ficha` : `${n}% abaixo da ficha`;
}

function semAcento(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function ehEmbalagem(nome: string): boolean {
  const n = semAcento(nome);
  return /caixa|bobina|adesivo|sache|etiqueta|saco a vacuo|filme pvc/.test(n);
}

export function expandirComida(foods: Comida[] | null, qty: number): Comida[] {
  return (foods ?? [])
    .filter((f) => f && !ehEmbalagem(f.name) && !ehEmbalagem(f.pretty))
    .map((f) => ({
      name: f.name,
      pretty: f.pretty,
      unit: f.unit,
      saiposId: f.saiposId ?? null,
      qty: Math.round(f.qty * qty * 10000) / 10000,
    }));
}

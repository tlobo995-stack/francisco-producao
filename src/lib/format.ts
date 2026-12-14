export function parseQuantidade(raw: unknown, unit: string): number | null {
  let n: number;
  if (typeof raw === "number") n = raw;
  else if (typeof raw === "string") {
    const t = raw.trim().replace(/\s/g, "").replace(",", ".");
    if (!/^\d+(\.\d+)?$/.test(t)) return null;
    n = Number(t);
  } else return null;
  if (!Number.isFinite(n) || n <= 0 || n > 100000) return null;
  if (unit === "UN") {
    if (Math.abs(n - Math.round(n)) > 1e-9) return null;
    return Math.round(n);
  }
  return Math.round(n * 10000) / 10000;
}

export function fmt(n: number, unit?: string): string {
  if (unit === "UN" && Math.abs(n - Math.round(n)) < 1e-9) {
    return Math.round(n).toLocaleString("pt-BR");
  }
  return n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });
}

export function campo(n: number | null | undefined, unit?: string): string {
  if (n == null || Number.isNaN(n)) return "";
  if (unit === "UN") return String(Math.round(n));
  const arred = Math.round(n * 10000) / 10000;
  return String(arred).replace(".", ",");
}

import { PedidoErro } from "./errors";
import { json } from "./http";

export function objeto(v: unknown): Record<string, unknown> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  return v as Record<string, unknown>;
}

export function falha(e: unknown): Response {
  if (e instanceof PedidoErro) {
    return json({ erro: e.message, codigo: e.codigo, ...(e.extra ?? {}) }, e.status);
  }
  if (e instanceof SyntaxError) return json({ erro: "Não entendi o pedido." }, 400);
  if (e instanceof Error && e.message === "grande") return json({ erro: "Arquivo grande demais." }, 413);
  console.error("falha na rota");
  return json({ erro: "Não foi possível concluir. Tente de novo." }, 500);
}

import { sessaoValida, tokenDoPedido } from "./auth";
import { json } from "./http";

export function checkCsrf(req: Request): Response | null {
  if (req.method === "GET" || req.method === "HEAD") return null;
  const site = req.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return null;
  if (site) return json({ erro: "Pedido recusado." }, 403);
  const origin = req.headers.get("origin");
  if (!origin || origin === "null") return json({ erro: "Pedido recusado." }, 403);
  return null;
}

export async function exigirSessao(req: Request): Promise<Response | null> {
  const csrf = checkCsrf(req);
  if (csrf) return csrf;
  const token = tokenDoPedido(req);
  if (!token || !(await sessaoValida(token))) {
    return json({ erro: "Entre de novo com a senha da equipe." }, 401);
  }
  return null;
}

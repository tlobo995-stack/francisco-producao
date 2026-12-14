import { cabecalhoCookie, encerrarSessao, tokenDoPedido } from "@/lib/auth";
import { checkCsrf } from "@/lib/guard";
import { falha } from "@/lib/falha";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const csrf = checkCsrf(req);
  if (csrf) return csrf;
  try {
    await encerrarSessao(tokenDoPedido(req));
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "set-cookie": cabecalhoCookie("", true),
      },
    });
  } catch (e) {
    return falha(e);
  }
}

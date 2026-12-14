import { exigirSessao } from "@/lib/guard";
import { falha } from "@/lib/falha";
import { json } from "@/lib/http";
import { painel } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const data = new URL(req.url).searchParams.get("data") ?? undefined;
    return json(await painel(data));
  } catch (e) {
    return falha(e);
  }
}

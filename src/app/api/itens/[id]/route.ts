import { exigirSessao } from "@/lib/guard";
import { falha, objeto } from "@/lib/falha";
import { json, lerJson } from "@/lib/http";
import { atualizarItem } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const { id } = await ctx.params;
    const item = await atualizarItem(id, objeto(await lerJson(req)));
    return json({ item });
  } catch (e) {
    return falha(e);
  }
}

import { exigirSessao } from "@/lib/guard";
import { falha, objeto } from "@/lib/falha";
import { json, lerJson } from "@/lib/http";
import { atualizarRegistro, excluirRegistro, marcarStatus } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const { id } = await ctx.params;
    const body = objeto(await lerJson(req));
    if (body.acao === "status") {
      const registro = await marcarStatus(id, body.status, body.pessoa, body.confirmar);
      return json({ registro });
    }
    const registro = await atualizarRegistro(id, body);
    return json({ registro });
  } catch (e) {
    return falha(e);
  }
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const { id } = await ctx.params;
    const body = objeto(await lerJson(req));
    await excluirRegistro(id, body.pessoa, body.confirmar);
    return json({ ok: true });
  } catch (e) {
    return falha(e);
  }
}

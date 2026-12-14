import { exigirSessao } from "@/lib/guard";
import { falha, objeto } from "@/lib/falha";
import { json, lerJson } from "@/lib/http";
import { dispensarExcluido, listarExcluidos, recuperarExcluido } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    return json({ excluidos: await listarExcluidos() });
  } catch (e) {
    return falha(e);
  }
}

export async function POST(req: Request) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const body = objeto(await lerJson(req));
    const auditId = Number(body.auditId);
    if (!Number.isInteger(auditId)) return json({ erro: "Não encontrado." }, 404);
    if (body.acao === "dispensar") {
      await dispensarExcluido(auditId, body.pessoa, body.confirmar);
      return json({ ok: true });
    }
    const registro = await recuperarExcluido(auditId, body.pessoa, body.confirmar);
    return json({ registro });
  } catch (e) {
    return falha(e);
  }
}

import { exigirSessao } from "@/lib/guard";
import { falha, objeto } from "@/lib/falha";
import { json, lerJson } from "@/lib/http";
import { adicionarPessoa, atualizarPessoa } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const body = objeto(await lerJson(req));
    return json({ pessoa: await adicionarPessoa(body.nome) }, 201);
  } catch (e) {
    return falha(e);
  }
}

export async function PATCH(req: Request) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const body = objeto(await lerJson(req));
    await atualizarPessoa(String(body.id ?? ""), body.active);
    return json({ ok: true });
  } catch (e) {
    return falha(e);
  }
}

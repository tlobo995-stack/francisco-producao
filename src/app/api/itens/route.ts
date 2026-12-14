import { exigirSessao } from "@/lib/guard";
import { falha, objeto } from "@/lib/falha";
import { json, lerJson } from "@/lib/http";
import { adicionarItem } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const item = await adicionarItem(objeto(await lerJson(req)));
    return json({ item }, 201);
  } catch (e) {
    return falha(e);
  }
}

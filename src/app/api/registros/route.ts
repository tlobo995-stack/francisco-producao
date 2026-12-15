import { exigirSessao } from "@/lib/guard";
import { falha, objeto } from "@/lib/falha";
import { json, lerJson } from "@/lib/http";
import { criarRegistro, criarVariasPerdas } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const body = objeto(await lerJson(req));
    const kind = body.kind === "perda" ? "perda" : body.kind === "contagem" ? "contagem" : body.kind === "producao" ? "producao" : null;
    if (!kind) return json({ erro: "Escolha produção, perda ou contagem." }, 400);
    if (kind === "perda" && Array.isArray(body.itens)) {
      const registros = await criarVariasPerdas(body);
      return json({ registros }, 201);
    }
    const registro = await criarRegistro(kind, body);
    return json({ registro }, 201);
  } catch (e) {
    return falha(e);
  }
}

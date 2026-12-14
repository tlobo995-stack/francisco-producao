import { exigirSessao } from "@/lib/guard";
import { falha, objeto } from "@/lib/falha";
import { json, lerJson } from "@/lib/http";
import { copiaAtual, restaurarCopia, restaurarDia } from "@/lib/repo";
import type { Item, Pessoa, Registro } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const copia = await copiaAtual();
    const dia = new Date().toISOString().slice(0, 10);
    return new Response(JSON.stringify(copia), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="francisco-copia-${dia}.json"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return falha(e);
  }
}

export async function POST(req: Request) {
  const negado = await exigirSessao(req);
  if (negado) return negado;
  try {
    const body = objeto(await lerJson(req, 8_000_000));
    if (typeof body.dia === "string") {
      const resultado = await restaurarDia(body.dia, body.pessoa, body.frase, body.confirmar);
      return json(resultado);
    }
    const copia = objeto(body.copia);
    const resultado = await restaurarCopia(
      {
        pessoas: copia.pessoas as Pessoa[] | undefined,
        itens: copia.itens as Item[] | undefined,
        registros: copia.registros as Registro[] | undefined,
      },
      body.pessoa,
      body.frase,
      body.confirmar,
    );
    return json(resultado);
  } catch (e) {
    return falha(e);
  }
}

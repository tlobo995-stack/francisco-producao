import { linhasDoDia, paraCsv, paraTexto } from "@/lib/exportar";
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
    const url = new URL(req.url);
    const formato = url.searchParams.get("formato") === "csv" ? "csv" : "texto";
    const escopo = url.searchParams.get("escopo") === "tudo" ? "tudo" : "pendente";
    const data = url.searchParams.get("data") ?? undefined;
    const estado = await painel(data);
    const linhas = linhasDoDia(estado.registros, escopo);
    if (formato === "csv") {
      const corpo = paraCsv(linhas);
      return new Response(corpo, {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="francisco-${estado.data}.csv"`,
          "cache-control": "no-store",
        },
      });
    }
    return json({ texto: paraTexto(estado.data, linhas, escopo), data: estado.data });
  } catch (e) {
    return falha(e);
  }
}

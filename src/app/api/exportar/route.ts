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
    const pedido = url.searchParams.get("formato");
    const formato = pedido === "csv" || pedido === "excel" ? pedido : "texto";
    const escopo = url.searchParams.get("escopo") === "tudo" ? "tudo" : "pendente";
    const data = url.searchParams.get("data") ?? undefined;
    const estado = await painel(data);
    const linhas = linhasDoDia(estado.registros, escopo);
    if (formato === "csv" || formato === "excel") {
      const corpo = paraCsv(linhas);
      const excel = formato === "excel";
      return new Response(corpo, {
        headers: {
          "content-type": excel ? "application/vnd.ms-excel; charset=utf-8" : "text/csv; charset=utf-8",
          "content-disposition": `attachment; filename="francisco-${estado.data}.${excel ? "xls" : "csv"}"`,
          "cache-control": "no-store",
        },
      });
    }
    return json({ texto: paraTexto(estado.data, linhas, escopo), data: estado.data });
  } catch (e) {
    return falha(e);
  }
}

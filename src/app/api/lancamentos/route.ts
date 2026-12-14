import { chaveConfere, chaveDoPedido, chaveLeitura } from "@/lib/auth";
import { tipoRotulo } from "@/lib/exportar";
import { falha } from "@/lib/falha";
import { json } from "@/lib/http";
import { painel } from "@/lib/repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const esperada = chaveLeitura();
    if (!esperada) return json({ erro: "A chave de leitura ainda não está pronta." }, 503);
    const informada = chaveDoPedido(req);
    if (informada === "" || !chaveConfere(informada, esperada)) {
      return json({ erro: "Chave inválida." }, 401);
    }
    const data = new URL(req.url).searchParams.get("data") ?? undefined;
    const estado = await painel(data);
    const lancamentos = estado.registros.map((r) => ({
      id: r.id,
      tipo: tipoRotulo(r),
      data: r.eventDate,
      hora: r.eventTime,
      item: r.itemName,
      idSaipos: r.saiposId,
      quantidade: r.qty,
      unidade: r.unit,
      pesoBruto: r.grossQty,
      unidadeBruto: r.grossUnit,
      responsavel: r.personName,
      motivo: r.reason,
      status: r.status === "lancado" ? "Lançado no Saipos" : "Pendente de lançar",
      lancadoNoSaipos: r.status === "lancado",
      lancadoEm: r.launchedAt,
      lancadoPor: r.launchedBy,
      linhas: r.breakdown,
    }));
    return json({ data: estado.data, lancamentos });
  } catch (e) {
    return falha(e);
  }
}

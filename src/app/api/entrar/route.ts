import {
  abrirSessao,
  cabecalhoCookie,
  codigoEquipe,
  ipDe,
  limparFalhas,
  loginBloqueado,
  novoToken,
  registrarFalha,
  normalizarSenha,
  senhaConfere,
} from "@/lib/auth";
import { checkCsrf } from "@/lib/guard";
import { falha, objeto } from "@/lib/falha";
import { json, lerJsonCurto } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const csrf = checkCsrf(req);
  if (csrf) return csrf;
  try {
    const ip = ipDe(req);
    if (await loginBloqueado(ip)) return json({ erro: "Muitas tentativas. Espere alguns minutos." }, 429);
    const body = objeto(await lerJsonCurto(req, 4_096));
    const senha = typeof body.senha === "string" ? normalizarSenha(body.senha) : "";
    const codigo = codigoEquipe();
    if (!codigo) return json({ erro: "A senha da equipe ainda não está pronta." }, 503);
    if (senha === "" || !senhaConfere(senha, codigo)) {
      await registrarFalha(ip);
      return json({ erro: "Senha incorreta." }, 401);
    }
    await limparFalhas(ip);
    const token = novoToken();
    await abrirSessao(token);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "set-cookie": cabecalhoCookie(token),
      },
    });
  } catch (e) {
    return falha(e);
  }
}

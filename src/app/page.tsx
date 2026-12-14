import { cookies } from "next/headers";
import { Cozinha } from "@/components/Cozinha";
import { Entrar } from "@/components/Entrar";
import { sessaoValida } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function Page() {
  const jar = await cookies();
  const token = jar.get("fp_sessao")?.value ?? "";
  const ok = token !== "" && (await sessaoValida(token));
  return ok ? <Cozinha /> : <Entrar />;
}

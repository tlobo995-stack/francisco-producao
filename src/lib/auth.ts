import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db";

export const SESSAO_SEGUNDOS = 60 * 24 * 60 * 60;

export function normalizarSenha(valor: string): string {
  return valor.trim().toLowerCase();
}

export function codigoEquipe(): string | null {
  const senha = normalizarSenha(process.env.FRANCISCO_SENHA ?? "");
  if (senha !== "") return senha;
  const v = normalizarSenha(process.env.FRANCISCO_ACESSO ?? "");
  return v === "" ? null : v;
}

export function chaveLeitura(): string | null {
  const v = process.env.FRANCISCO_LEITURA?.trim() ?? "";
  return v === "" ? null : v;
}

export function chaveDoPedido(req: Request): string {
  const direta = req.headers.get("x-francisco-chave")?.trim() ?? "";
  if (direta !== "") return direta;
  const auth = req.headers.get("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) return auth.slice(7).trim();
  return "";
}

export function chaveConfere(informada: string, esperada: string): boolean {
  return senhaConfere(informada, esperada);
}

export function senhaConfere(informada: string, esperada: string): boolean {
  const a = createHash("sha256").update(informada, "utf8").digest();
  const b = createHash("sha256").update(esperada, "utf8").digest();
  return timingSafeEqual(a, b);
}

export function novoToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenDoPedido(req: Request): string {
  const c = req.headers.get("cookie") ?? "";
  const m = c.match(/(?:^|;\s*)fp_sessao=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}

export function cabecalhoCookie(token: string, apagar = false): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  if (apagar) return `fp_sessao=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax${secure}`;
  return `fp_sessao=${token}; HttpOnly; Path=/; Max-Age=${SESSAO_SEGUNDOS}; SameSite=Lax${secure}`;
}

export async function abrirSessao(token: string): Promise<void> {
  await sql(`delete from sessions where expires_at < now()`);
  await sql(
    `insert into sessions (token_hash, expires_at) values ($1, now() + interval '60 days')`,
    [hashToken(token)],
  );
}

export async function sessaoValida(token: string): Promise<boolean> {
  if (!token || token.length < 20) return false;
  const rows = await sql<{ ok: number }>(
    `select 1 as ok from sessions where token_hash = $1 and expires_at > now()`,
    [hashToken(token)],
  );
  return rows.length > 0;
}

export async function encerrarSessao(token: string): Promise<void> {
  if (!token) return;
  await sql(`delete from sessions where token_hash = $1`, [hashToken(token)]);
}

export function ipDe(_req: Request): string {
  // Uma conta só para a equipe. Endereços no pedido (X-Forwarded-For e semelhantes)
  // não separam o limite: trocar o cabeçalho não recomeça as tentativas.
  return "equipe";
}

export async function loginBloqueado(ip: string): Promise<boolean> {
  const rows = await sql<{ failures: number; window_start: string | Date }>(
    `select failures, window_start from login_guard where ip = $1`,
    [ip],
  );
  const row = rows[0];
  if (!row) return false;
  const start = new Date(row.window_start).getTime();
  if (Date.now() - start > 10 * 60 * 1000) return false;
  return Number(row.failures) >= 20;
}

export async function registrarFalha(ip: string): Promise<void> {
  await sql(
    `insert into login_guard (ip, failures, window_start) values ($1, 1, now())
     on conflict (ip) do update set
       failures = case when login_guard.window_start < now() - interval '10 minutes' then 1 else login_guard.failures + 1 end,
       window_start = case when login_guard.window_start < now() - interval '10 minutes' then now() else login_guard.window_start end`,
    [ip],
  );
}

export async function limparFalhas(ip: string): Promise<void> {
  await sql(`delete from login_guard where ip = $1`, [ip]);
}

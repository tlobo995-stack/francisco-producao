export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export async function lerJson(req: Request, max = 1_000_000): Promise<unknown> {
  const text = await req.text();
  if (text.length > max) {
    const err = new Error("grande");
    throw err;
  }
  if (text.trim() === "") return {};
  return JSON.parse(text);
}

export async function lerJsonCurto(req: Request, max: number): Promise<unknown> {
  const declarado = req.headers.get("content-length");
  if (declarado != null && declarado !== "") {
    const n = Number(declarado);
    if (!Number.isFinite(n) || n < 0 || n > max) {
      throw new Error("grande");
    }
  }
  const text = await lerTextoAte(req, max);
  if (text.trim() === "") return {};
  return JSON.parse(text);
}

async function lerTextoAte(req: Request, max: number): Promise<string> {
  const stream = req.body;
  if (!stream) return "";
  const reader = stream.getReader();
  const partes: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > max) {
        await reader.cancel().catch(() => undefined);
        throw new Error("grande");
      }
      partes.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const parte of partes) {
    buf.set(parte, offset);
    offset += parte.byteLength;
  }
  return new TextDecoder().decode(buf);
}

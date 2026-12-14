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

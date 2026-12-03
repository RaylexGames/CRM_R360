import { z } from "zod";
import { assistanceApiUrl } from "../../../../../lib/assistance";
import { sessionAccessToken, webAuthSettings } from "../../../../../lib/gestoria-auth";
import { readBody } from "../../../../../lib/request-body";

const cacheHeaders = { "Cache-Control": "no-store" };
type Context = { params: Promise<{ casePath?: string[] }> };

function empty(status: number) {
  return new Response(null, { status, headers: cacheHeaders });
}

async function proxy(request: Request, { params }: Context) {
  const settings = webAuthSettings();
  if (!settings) return empty(404);
  const write = request.method === "POST";
  if (write && request.headers.get("origin") !== settings.origin) return empty(403);
  const token = await sessionAccessToken(settings);
  if (!token) return empty(401);

  const parts = (await params).casePath ?? [];
  const collection = parts.length === 0;
  const caseId = z.uuid().safeParse(parts[0]).data;
  if (!collection && (!caseId || (write ? parts.length !== 2 || parts[1] !== "movimientos" : parts.length !== 1))) {
    return empty(404);
  }
  const url = assistanceApiUrl(settings.tenantId, collection ? "" : write ? `/${caseId}/movimientos` : `/${caseId}`);
  if (!write) {
    const query = new URL(request.url).searchParams;
    for (const key of collection ? ["referencia", "antes"] : ["antes"]) {
      const values = query.getAll(key);
      if (values.length > 1) return empty(400);
      if (values.length === 1) url.searchParams.set(key, values[0]);
    }
  }
  let body: Uint8Array<ArrayBuffer> | undefined;
  if (write) {
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return empty(415);
    const bytes = await readBody(request, 16_384);
    if (!bytes) return empty(413);
    body = new Uint8Array(bytes);
  }
  try {
    const response = await fetch(url, {
      method: request.method,
      body,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(write && { "Content-Type": "application/json" }),
        ...(write && collection && { "Idempotency-Key": request.headers.get("idempotency-key") ?? "" }),
      },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok && ![400, 409].includes(response.status)) {
      await response.body?.cancel();
      return empty(response.status);
    }
    return new Response(response.body, {
      status: response.status,
      headers: { ...cacheHeaders, "Content-Type": "application/json" },
    });
  } catch {
    return empty(503);
  }
}

export const GET = proxy;
export const POST = proxy;

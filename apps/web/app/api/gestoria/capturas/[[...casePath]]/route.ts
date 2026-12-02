import { z } from "zod";
import { sessionAccessToken, webAuthSettings } from "../../../../../lib/gestoria-auth";

const cacheHeaders = { "Cache-Control": "no-store" };
type Context = { params: Promise<{ casePath?: string[] }> };

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const limit = 16_384;
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks, size).toString("utf8");
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return undefined;
    }
    chunks.push(value);
  }
}

async function proxy(request: Request, { params }: Context) {
  const settings = webAuthSettings();
  if (!settings) return new Response(null, { status: 404, headers: cacheHeaders });

  const method = request.method;
  const write = method !== "GET";
  if (write && request.headers.get("origin") !== settings.origin) {
    return new Response(null, { status: 403, headers: cacheHeaders });
  }

  const token = await sessionAccessToken(settings);
  if (!token) return new Response(null, { status: 401, headers: cacheHeaders });

  const parts = (await params).casePath ?? [];
  const id = z.uuid().safeParse(parts[0]);
  const isCollection = parts.length === 0;
  const isDetail = parts.length === 1 && id.success;
  const detailAction = parts.length === 2 && id.success ? parts[1] : undefined;
  const action = method === "GET" && detailAction === "historial" ||
    method === "PATCH" && detailAction === "documentos" ||
    method === "POST" && (detailAction === "tomar" || detailAction === "devolver")
    ? detailAction : undefined;
  const validPath = Boolean(action) || (method === "POST" ? isCollection : isCollection ? method === "GET" : isDetail);
  if (!validPath) {
    return new Response(null, { status: 404, headers: cacheHeaders });
  }

  let body: string | undefined;
  if (write) {
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
      return new Response(null, { status: 415, headers: cacheHeaders });
    }
    body = await readBody(request);
    if (body === undefined) return new Response(null, { status: 413, headers: cacheHeaders });
  }

  const base = process.env.API_BASE_URL ?? "http://127.0.0.1:3001";
  const path = `/api/v1/cuentas/${settings.tenantId}/gestoria/capturas`;
  const url = new URL(id.success ? `${path}/${id.data}${action ? `/${action}` : ""}` : path, base);
  if (method === "GET" && isCollection) {
    const query = new URL(request.url).searchParams;
    for (const key of ["after", "bandeja", "referencia"]) {
      const values = query.getAll(key);
      if (values.length > 1) return new Response(null, { status: 400, headers: cacheHeaders });
      if (values.length === 1) url.searchParams.set(key, values[0]);
    }
  }
  try {
    const result = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(write ? { "Content-Type": "application/json" } : {}),
        ...(method === "POST" && isCollection ? { "Idempotency-Key": request.headers.get("idempotency-key") ?? "" } : {}),
      },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(5_000),
    });
    if (!result.ok) {
      await result.body?.cancel();
      return new Response(null, { status: result.status, headers: cacheHeaders });
    }
    return new Response(result.body, {
      status: result.status, headers: { ...cacheHeaders, "Content-Type": "application/json" },
    });
  } catch {
    return new Response(null, { status: 503, headers: cacheHeaders });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;

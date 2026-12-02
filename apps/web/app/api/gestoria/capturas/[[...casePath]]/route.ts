import { z } from "zod";
import { maxVehicleFileBytes } from "@r360/shared";
import { sessionAccessToken, webAuthSettings } from "../../../../../lib/gestoria-auth";

const cacheHeaders = { "Cache-Control": "no-store" };
type Context = { params: Promise<{ casePath?: string[] }> };

async function readBody(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks, size);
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
  const upload = method === "POST" && detailAction === "archivos";
  const fileId = parts.length === 3 && id.success && parts[1] === "archivos" && method === "GET"
    ? z.uuid().safeParse(parts[2]) : undefined;
  const download = fileId?.success;
  const operationHistory = method === "GET" && id.success && parts.length === 3 &&
    parts[1] === "operacion" && parts[2] === "historial";
  const action = method === "GET" && detailAction === "historial" ||
    method === "PATCH" && detailAction === "documentos" ||
    (method === "GET" || method === "POST") && detailAction === "operacion" || upload ||
    method === "POST" && (detailAction === "tomar" || detailAction === "devolver")
    ? detailAction : undefined;
  const validPath = download || operationHistory || Boolean(action) ||
    (method === "POST" ? isCollection : isCollection ? method === "GET" : isDetail);
  if (!validPath) {
    return new Response(null, { status: 404, headers: cacheHeaders });
  }

  const contentType = request.headers.get("content-type") ?? "";
  let body: Uint8Array<ArrayBuffer> | undefined;
  if (write) {
    if (contentType.split(";")[0] !== (upload ? "multipart/form-data" : "application/json")) {
      return new Response(null, { status: 415, headers: cacheHeaders });
    }
    const bytes = await readBody(request, upload ? maxVehicleFileBytes + 8192 : 16_384);
    if (bytes === undefined) return new Response(null, { status: 413, headers: cacheHeaders });
    body = new Uint8Array(bytes);
  }

  const base = process.env.API_BASE_URL ?? "http://127.0.0.1:3001";
  const path = `/api/v1/cuentas/${settings.tenantId}/gestoria/capturas`;
  const suffix = fileId?.success ? `/archivos/${fileId.data}` : operationHistory ? "/operacion/historial" : action ? `/${action}` : "";
  const url = new URL(id.success ? `${path}/${id.data}${suffix}` : path, base);
  if (method === "GET" && (isCollection || operationHistory)) {
    const query = new URL(request.url).searchParams;
    for (const key of operationHistory ? ["antes"] : ["after", "bandeja", "referencia"]) {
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
        ...(write ? { "Content-Type": contentType } : {}),
        ...(method === "POST" && isCollection ? { "Idempotency-Key": request.headers.get("idempotency-key") ?? "" } : {}),
      },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(upload || download ? 20_000 : 5_000),
    });
    if (!result.ok) {
      if (!upload && !(action === "operacion" && write)) await result.body?.cancel();
      else if ([400, 409, 413].includes(result.status)) {
        return new Response(result.body, {
          status: result.status, headers: { ...cacheHeaders, "Content-Type": "application/json" },
        });
      } else await result.body?.cancel();
      return new Response(null, { status: result.status, headers: cacheHeaders });
    }
    return new Response(result.body, {
      status: result.status, headers: {
        ...cacheHeaders,
        "Content-Type": download ? result.headers.get("content-type") ?? "application/octet-stream" : "application/json",
        ...(download ? {
          "Content-Disposition": result.headers.get("content-disposition") ?? "attachment",
          "X-Content-Type-Options": "nosniff",
        } : {}),
      },
    });
  } catch {
    return new Response(null, { status: 503, headers: cacheHeaders });
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;

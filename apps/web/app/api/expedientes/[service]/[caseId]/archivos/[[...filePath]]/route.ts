import { maxVehicleFileBytes } from "@r360/shared";
import { z } from "zod";
import { sessionAccessToken, webAuthSettings } from "../../../../../../../lib/gestoria-auth";
import { readBody } from "../../../../../../../lib/request-body";

type Context = { params: Promise<{ service: string; caseId: string; filePath?: string[] }> };

async function proxy(request: Request, { params }: Context) {
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  const { service, caseId, filePath = [] } = await params;
  const upload = request.method === "POST";
  const uuid = z.uuid();
  if ((service !== "asistencia" && service !== "mediacion") || !uuid.safeParse(caseId).success ||
    (upload ? filePath.length !== 0 : filePath.length !== 1 || !uuid.safeParse(filePath[0]).success)) {
    return new Response(null, { status: 404, headers });
  }
  const settings = webAuthSettings();
  if (!settings) return new Response(null, { status: 404, headers });
  if (upload && request.headers.get("origin") !== settings.origin) return new Response(null, { status: 403, headers });
  const token = await sessionAccessToken(settings);
  if (!token) return new Response(null, { status: 401, headers });
  const contentType = request.headers.get("content-type") ?? "";

  try {
    let body: Uint8Array<ArrayBuffer> | undefined;
    if (upload) {
      if (contentType.split(";")[0] !== "multipart/form-data") return new Response(null, { status: 415, headers });
      const bytes = await readBody(request, maxVehicleFileBytes + 8192);
      if (!bytes) return new Response(null, { status: 413, headers });
      body = new Uint8Array(bytes);
    }
    const path = `/api/v1/cuentas/${settings.tenantId}/${service}/expedientes/${caseId}/archivos`;
    const url = new URL(upload ? path : `${path}/${filePath[0]}`, process.env.API_BASE_URL ?? "http://127.0.0.1:3001");
    const response = await fetch(url, {
      method: request.method, headers: { Authorization: `Bearer ${token}`, ...(upload && { "Content-Type": contentType }) },
      body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20_000),
    });
    if (response.ok && !upload) return new Response(response.body, {
      headers: {
        ...headers,
        "Content-Type": response.headers.get("content-type") ?? "application/octet-stream",
        "Content-Disposition": response.headers.get("content-disposition") ?? "attachment",
      },
    });
    if (upload && (response.ok || [400, 409, 413].includes(response.status))) {
      return new Response(response.body, { status: response.status, headers: { ...headers, "Content-Type": "application/json" } });
    }
    await response.body?.cancel();
    return new Response(null, { status: response.status, headers });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}

export const GET = proxy;
export const POST = proxy;

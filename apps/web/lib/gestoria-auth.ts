import { createHmac } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import * as oidc from "openid-client";
import { z } from "zod";

function isHttpOrigin(value: string) {
  const url = new URL(value);
  return url.origin === value && (url.protocol === "https:" ||
    (url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname)));
}

const settingsSchema = z.object({
  origin: z.url().refine(isHttpOrigin),
  issuer: z.url({ protocol: /^https$/ }),
  clientId: z.string().min(1),
  clientSecret: z.string().min(1),
  audience: z.url({ protocol: /^https$/ }),
  cognitoScope: z.string().regex(/^\S+$/).optional(),
  tenantId: z.uuid(),
  secret: z.string().regex(/^[0-9a-f]{64}$/i),
}).refine((settings) => !settings.cognitoScope || settings.cognitoScope.startsWith(`${settings.audience}/`), {
  path: ["cognitoScope"], message: "El scope de Cognito debe corresponder a la API.",
});

export function webAuthSettings() {
  if (process.env.R360_WEB_AUTH !== "true") return undefined;
  return settingsSchema.parse({
    origin: process.env.R360_WEB_ORIGIN,
    issuer: process.env.R360_OIDC_ISSUER,
    clientId: process.env.R360_OIDC_CLIENT_ID,
    clientSecret: process.env.R360_OIDC_CLIENT_SECRET,
    audience: process.env.R360_OIDC_API_AUDIENCE,
    cognitoScope: process.env.R360_OIDC_COGNITO_SCOPE || undefined,
    tenantId: process.env.R360_GESTORIA_TENANT_ID,
    secret: process.env.R360_WEB_SESSION_KEY,
  });
}

export type WebAuthSettings = NonNullable<ReturnType<typeof webAuthSettings>>;

export const sessionName = "r360_session";
export const transactionName = "r360_oidc";

const signInDestinations = { inicio: "/", gestoria: "/gestoria", asistencia: "/asistencia", mediacion: "/mediacion" } as const;
const destinationSchema = z.enum(["inicio", "gestoria", "asistencia", "mediacion"]);
type SignInDestination = z.infer<typeof destinationSchema>;
export function signInDestination(value: string | null) {
  return destinationSchema.safeParse(value).data ?? "gestoria";
}

export function signInPath(destination: SignInDestination) {
  return signInDestinations[destination];
}

const transactionSchema = z.object({
  state: z.string(), nonce: z.string(), verifier: z.string(), destination: destinationSchema.default("gestoria"),
});
const sessionSchema = z.object({ token: z.string().min(1) });

const providerErrors = new Set([
  "access_denied", "interaction_required", "invalid_client", "invalid_grant", "invalid_request",
  "invalid_scope", "login_required", "server_error", "temporarily_unavailable", "unauthorized_client",
]);
const clientErrors = new Set([
  "OAUTH_ABORT", "OAUTH_INVALID_RESPONSE", "OAUTH_JSON_ATTRIBUTE_COMPARISON_FAILED",
  "OAUTH_JWT_CLAIM_COMPARISON_FAILED", "OAUTH_JWT_TIMESTAMP_CHECK_FAILED", "OAUTH_PARSE_ERROR",
  "OAUTH_RESPONSE_IS_NOT_CONFORM", "OAUTH_RESPONSE_IS_NOT_JSON", "OAUTH_TIMEOUT",
]);
const tokenClaims = new Set(["aud", "auth_time", "azp", "exp", "iat", "iss", "nbf", "nonce"]);

type SignInStep = "start" | "transaction" | "discovery" | "exchange" | "session";

export function logSignInFailure(step: SignInStep, error: unknown, exchangeRef?: string) {
  let reason = "unexpected";
  if (error instanceof oidc.AuthorizationResponseError || error instanceof oidc.ResponseBodyError) {
    reason = providerErrors.has(error.error) ? error.error : "provider_error";
  } else if (error instanceof oidc.ClientError) {
    reason = error.code && clientErrors.has(error.code) ? error.code : "oidc_client_error";
    const details: unknown = error.cause instanceof Error ? error.cause.cause : undefined;
    if (details && typeof details === "object" && "claim" in details &&
        typeof details.claim === "string" && tokenClaims.has(details.claim)) {
      reason += ` ${details.claim}`;
    }
  } else if (error instanceof z.ZodError) {
    reason = "validation_error";
  } else if (error instanceof TypeError) {
    reason = "runtime_error";
  }
  // Las excepciones pueden contener URLs de retorno, cuerpos HTTP o datos del token.
  console.warn("[R360 auth]", step, reason, ...(exchangeRef ? [`ref=${exchangeRef}`] : []));
}

function key(settings: WebAuthSettings) {
  return Buffer.from(settings.secret, "hex");
}

function cookieOptions(settings: WebAuthSettings) {
  return { httpOnly: true, secure: settings.origin.startsWith("https:"), sameSite: "lax" as const, path: "/" };
}

async function storeCookie(
  settings: WebAuthSettings,
  name: string,
  data: Record<string, string>,
  lifetime: number,
) {
  const value = await new EncryptJWT(data)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setAudience(name)
    .setIssuer(settings.origin)
    .setExpirationTime(Math.floor(Date.now() / 1000) + lifetime)
    .encrypt(key(settings));
  if (value.length > 3_800) throw new Error("La sesión excede el tamaño de una cookie.");
  (await cookies()).set(name, value, { ...cookieOptions(settings), maxAge: lifetime });
}

async function readCookie(settings: WebAuthSettings, name: string) {
  const value = (await cookies()).get(name)?.value;
  if (!value) return undefined;
  try {
    const { payload } = await jwtDecrypt(value, key(settings), {
      audience: name, issuer: settings.origin, keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"],
      requiredClaims: ["exp"],
    });
    return payload;
  } catch {
    return undefined;
  }
}

export async function clearAuthCookie(settings: WebAuthSettings, name: string) {
  (await cookies()).set(name, "", { ...cookieOptions(settings), maxAge: 0 });
}

export async function sessionAccessToken(settings: WebAuthSettings) {
  const result = sessionSchema.safeParse(await readCookie(settings, sessionName));
  return result.success ? result.data.token : undefined;
}

export function authRedirect(settings: WebAuthSettings, path: string) {
  return NextResponse.redirect(new URL(path, settings.origin), {
    status: 303,
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}

function discover(settings: WebAuthSettings) {
  return oidc.discovery(
    new URL(settings.issuer),
    settings.clientId,
    undefined,
    oidc.ClientSecretBasic(settings.clientSecret),
    { timeout: 5 },
  );
}

export async function beginSignIn(settings: WebAuthSettings, destination: SignInDestination) {
  const configuration = await discover(settings);
  const transaction = {
    state: oidc.randomState(),
    nonce: oidc.randomNonce(),
    verifier: oidc.randomPKCECodeVerifier(),
    destination,
  };
  const url = oidc.buildAuthorizationUrl(configuration, {
    redirect_uri: new URL("/auth/callback", settings.origin).href,
    prompt: "login",
    ...(settings.cognitoScope ? { scope: `openid ${settings.cognitoScope}` } : {
      scope: "openid", resource: settings.audience,
    }),
    state: transaction.state,
    nonce: transaction.nonce,
    code_challenge: await oidc.calculatePKCECodeChallenge(transaction.verifier),
    code_challenge_method: "S256",
  });
  await storeCookie(settings, transactionName, transaction, 600);
  return url;
}

export async function completeSignIn(settings: WebAuthSettings, request: Request) {
  let step: SignInStep = "transaction";
  let exchangeRef: string | undefined;
  try {
    const transaction = transactionSchema.parse(await readCookie(settings, transactionName));
    const callback = new URL("/auth/callback", settings.origin);
    callback.search = new URL(request.url).search;
    step = "discovery";
    const configuration = await discover(settings);
    step = "exchange";
    const code = callback.searchParams.get("code");
    if (code) {
      exchangeRef = createHmac("sha256", key(settings)).update("r360-oidc-code:").update(code)
        .digest("hex").slice(0, 16);
    }
    // Cognito conserva la audiencia solicitada al autorizar este código.
    const result = await oidc.authorizationCodeGrant(configuration, callback, {
      expectedState: transaction.state,
      expectedNonce: transaction.nonce,
      pkceCodeVerifier: transaction.verifier,
    });
    step = "session";
    if (!result.access_token || result.token_type.toLowerCase() !== "bearer" ||
        !result.expires_in || result.expires_in <= 0) {
      throw new Error("El proveedor no emitió un token de acceso válido.");
    }
    await storeCookie(settings, sessionName, { token: result.access_token }, Math.min(result.expires_in, 3_600));
    if (exchangeRef) console.info("[R360 auth] session established", `ref=${exchangeRef}`);
    return signInPath(transaction.destination);
  } catch (error) {
    logSignInFailure(step, error, exchangeRef);
    throw error;
  }
}

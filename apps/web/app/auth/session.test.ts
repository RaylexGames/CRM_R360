import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET as login } from "./login/route";
import { POST as logout } from "./logout/route";

const { setCookie } = vi.hoisted(() => ({ setCookie: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: setCookie }) }));

const origin = "https://r360.example.test";
const issuer = "https://oidc.example.test";
const audience = origin + "/api";

beforeEach(() => {
  const settings = {
    R360_WEB_AUTH: "true",
    R360_WEB_ORIGIN: origin,
    R360_OIDC_ISSUER: issuer,
    R360_OIDC_CLIENT_ID: "cliente-pruebas",
    R360_OIDC_CLIENT_SECRET: "secreto-local",
    R360_OIDC_API_AUDIENCE: audience,
    R360_OIDC_COGNITO_SCOPE: audience + "/gestoria",
    R360_GESTORIA_TENANT_ID: "01000000-0000-4000-8000-000000000000",
    R360_WEB_SESSION_KEY: "ab".repeat(32),
  };
  for (const [name, value] of Object.entries(settings)) vi.stubEnv(name, value);
  setCookie.mockClear();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("cierra la sesión y el siguiente inicio exige autenticación nueva en Cognito", async () => {
  const provider = vi.fn().mockResolvedValue(Response.json({
    issuer,
    authorization_endpoint: issuer + "/oauth2/authorize",
    token_endpoint: issuer + "/oauth2/token",
  }));
  vi.stubGlobal("fetch", provider);

  const signedOut = await logout(new Request(origin + "/auth/logout", { method: "POST", headers: { Origin: origin } }));
  expect(signedOut.status).toBe(303);
  expect(signedOut.headers.get("location")).toBe(origin + "/");
  const clearedCookie = expect.objectContaining({ maxAge: 0, path: "/", secure: true, httpOnly: true });
  expect(setCookie.mock.calls).toEqual([
    ["r360_session", "", clearedCookie],
    ["r360_oidc", "", clearedCookie],
  ]);
  expect(provider).not.toHaveBeenCalled();

  const signedIn = await login(new Request(origin + "/auth/login?destino=asistencia"));
  expect(signedIn.status).toBe(303);
  expect(signedIn.headers.get("cache-control")).toBe("no-store");
  const authorize = new URL(signedIn.headers.get("location") ?? "");
  expect(authorize.origin + authorize.pathname).toBe(issuer + "/oauth2/authorize");
  expect(Object.fromEntries(authorize.searchParams)).toMatchObject({
    prompt: "login",
    redirect_uri: origin + "/auth/callback",
    scope: "openid " + audience + "/gestoria",
    response_type: "code",
    code_challenge_method: "S256",
    code_challenge: expect.any(String),
    nonce: expect.any(String),
    state: expect.any(String),
  });
  expect(setCookie).toHaveBeenLastCalledWith("r360_oidc", expect.any(String), expect.objectContaining({ maxAge: 600 }));
});

it("rechaza el cierre desde otro sitio y conserva las cookies", async () => {
  const response = await logout(new Request(origin + "/auth/logout", {
    method: "POST",
    headers: { Origin: "https://otro.example.test" },
  }));
  expect(response.status).toBe(403);
  expect(setCookie).not.toHaveBeenCalled();
});

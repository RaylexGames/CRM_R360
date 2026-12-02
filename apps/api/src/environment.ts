import { resolve } from "node:path";
import { config } from "dotenv";
import { z } from "zod";

const httpsUrl = z.url({ protocol: /^https$/ }).refine((value) => {
  const url = new URL(value);
  return !url.username && !url.password && !url.hash;
});

const environmentSchema = z.object({
  OIDC_ISSUER: httpsUrl.optional(),
  OIDC_JWKS_URL: httpsUrl.optional(),
  OIDC_API_AUDIENCE: z.string().trim().min(1).optional(),
  OIDC_COGNITO_CLIENT_ID: z.string().trim().min(1).optional(),
  OIDC_COGNITO_SCOPE: z.preprocess((value) => value === "" ? undefined : value, z.string().regex(/^\S+$/).optional()),
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  API_HOST: z.string().min(1).default("127.0.0.1"),
  SWAGGER_ENABLED: z.enum(["true", "false"]).default("false"),
}).refine((env) => {
  const oidc = [env.OIDC_ISSUER, env.OIDC_JWKS_URL, env.OIDC_API_AUDIENCE];
  return oidc.every(Boolean) || oidc.every((value) => value === undefined);
}, { path: ["OIDC_ISSUER"], message: "Configura las tres variables OIDC juntas." }).refine((env) => {
  if (!env.OIDC_COGNITO_SCOPE) return true;
  return Boolean(env.OIDC_ISSUER && env.OIDC_COGNITO_CLIENT_ID && env.OIDC_API_AUDIENCE &&
    env.OIDC_COGNITO_SCOPE.startsWith(`${env.OIDC_API_AUDIENCE}/`));
}, { path: ["OIDC_COGNITO_SCOPE"], message: "Configura el cliente Cognito y un scope de la API." });

export function loadEnvironment() {
  config({ path: resolve(__dirname, "../../../.env"), quiet: true });
  const result = environmentSchema.safeParse(process.env);
  if (!result.success) {
    const variables = Object.keys(z.flattenError(result.error).fieldErrors);
    throw new Error(`Revisa las variables de entorno: ${variables.join(", ")}`);
  }
  return result.data;
}

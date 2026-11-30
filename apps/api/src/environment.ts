import { resolve } from "node:path";
import { config } from "dotenv";
import { z } from "zod";

const environmentSchema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  API_HOST: z.string().min(1).default("127.0.0.1"),
  SWAGGER_ENABLED: z.enum(["true", "false"]).default("false"),
});

export function loadEnvironment() {
  config({ path: resolve(__dirname, "../../../.env"), quiet: true });
  const result = environmentSchema.safeParse(process.env);
  if (!result.success) {
    const variables = Object.keys(z.flattenError(result.error).fieldErrors);
    throw new Error(`Revisa las variables de entorno: ${variables.join(", ")}`);
  }
  return result.data;
}

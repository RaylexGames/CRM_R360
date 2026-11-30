import { Controller, Get, Header, ServiceUnavailableException } from "@nestjs/common";
import { ApiOkResponse, ApiServiceUnavailableResponse, ApiTags } from "@nestjs/swagger";
import type { HealthResponse } from "@r360/shared";
import { DatabaseService } from "../database.module.js";

@ApiTags("Salud")
@Controller("health")
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  @ApiOkResponse({ description: "PostgreSQL y el esquema inicial están disponibles.", schema: {
    type: "object",
    required: ["status"],
    properties: { status: { type: "string", enum: ["ok"] } },
  } })
  @ApiServiceUnavailableResponse({ description: "La base de datos no está lista.", schema: {
    type: "object",
    required: ["status"],
    properties: { status: { type: "string", enum: ["unavailable"] } },
  } })
  async check(): Promise<HealthResponse> {
    try {
      // El límite cero valida la tabla y sus permisos sin leer registros.
      await this.database.client.$queryRaw`SELECT id FROM tenants LIMIT 0`;
      return { status: "ok" };
    } catch {
      throw new ServiceUnavailableException({ status: "unavailable" } satisfies HealthResponse);
    }
  }
}

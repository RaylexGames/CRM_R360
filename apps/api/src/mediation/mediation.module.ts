import { BadRequestException, Body, Controller, Get, Header, Headers, Module, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { mediationIntakeSchema, mediationSearchSchema } from "@r360/shared";
import { z } from "zod";
import { OidcAccessGuard, type AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { DatabaseModule } from "../database.module.js";
import { MediationService } from "./mediation.service.js";

const uuid = z.uuid().transform((value) => value.toLowerCase());
const beforeCursor = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().positive().max(2_147_483_647));
type IdentityRequest = { identity: AuthenticatedIdentity };

function validate<T>(schema: z.ZodType<T>, input: unknown, message: string) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new BadRequestException(message);
  return parsed.data;
}

@ApiTags("Mediación")
@ApiBearerAuth()
@UseGuards(OidcAccessGuard)
@Controller("cuentas/:tenantId/mediacion/expedientes")
class MediationController {
  constructor(private readonly mediation: MediationService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list(@Req() request: IdentityRequest, @Param("tenantId") tenant: string, @Query("buscar") search: unknown, @Query("antes") before: unknown) {
    return this.mediation.list(validate(uuid, tenant, "Cuenta inválida."), request.identity,
      validate(mediationSearchSchema.optional(), search, "Escribe entre 2 y 150 caracteres para buscar."),
      validate(beforeCursor.optional(), before, "Cursor inválido."));
  }

  @Post()
  @Header("Cache-Control", "no-store")
  capture(@Req() request: IdentityRequest, @Param("tenantId") tenant: string, @Headers("idempotency-key") key: unknown, @Body() input: unknown) {
    return this.mediation.create(validate(uuid, tenant, "Cuenta inválida."), request.identity,
      validate(uuid, key, "Clave de guardado inválida."), validate(mediationIntakeSchema, input, "Revisa los datos del expediente."));
  }

  @Get(":caseId")
  @Header("Cache-Control", "no-store")
  detail(@Req() request: IdentityRequest, @Param("tenantId") tenant: string, @Param("caseId") id: string) {
    return this.mediation.detail(validate(uuid, tenant, "Cuenta inválida."), request.identity, validate(uuid, id, "Expediente inválido."));
  }
}

@Module({
  imports: [DatabaseModule],
  controllers: [MediationController],
  providers: [MediationService, OidcAccessGuard],
})
export class MediationModule {}

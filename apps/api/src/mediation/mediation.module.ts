import { FileInterceptor } from "@nestjs/platform-express";
import type { UploadedEvidence } from "../case-evidence/file-format.js";
import { BadRequestException, Body, Controller, Get, Header, Headers, HttpCode, Module, Param, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { maxVehicleFileBytes, mediationChangeSchema, mediationIntakeSchema, mediationSearchSchema } from "@r360/shared";
import { z } from "zod";
import { OidcAccessGuard, type AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { DatabaseModule } from "../database.module.js";
import { MediationService } from "./mediation.service.js";

const uuid = z.uuid().transform((value) => value.toLowerCase());
const beforeCursor = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().positive().max(2_147_483_647));
const evidenceRevision = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().min(0).max(2_147_483_646));
const evidenceTarget = z.object({ tenantId: uuid, caseId: uuid });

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
  @Post(":caseId/movimientos")
  @Header("Cache-Control", "no-store")
  @HttpCode(204)
  async apply(@Req() request: IdentityRequest, @Param() path: unknown, @Body() input: unknown) {
    const { tenantId, caseId } = validate(evidenceTarget, path, "Expediente inválido.");
    const { revision, movement } = validate(mediationChangeSchema, input, "Revisa los datos del movimiento.");
    await this.mediation.apply(tenantId, request.identity, caseId, revision, movement);
  }

  @Post(":caseId/archivos")
  @Header("Cache-Control", "no-store")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: maxVehicleFileBytes, files: 1, fields: 1, fieldSize: 16 } }))
  upload(@Req() request: IdentityRequest, @Param() path: unknown, @Body("revision") input: unknown, @UploadedFile() file?: UploadedEvidence) {
    if (!file) throw new BadRequestException("Selecciona un archivo.");
    const { tenantId, caseId } = validate(evidenceTarget, path, "Expediente inválido.");
    return this.mediation.upload(tenantId, request.identity, caseId, validate(evidenceRevision, input, "Revisión inválida."), file);
  }

  @Get(":caseId/archivos/:fileId")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  download(@Req() request: IdentityRequest, @Param() path: unknown, @Param("fileId") id: string) {
    const { tenantId, caseId } = validate(evidenceTarget, path, "Expediente inválido.");
    return this.mediation.download(tenantId, request.identity, caseId, validate(uuid, id, "Archivo inválido."));
  }

}

@Module({
  imports: [DatabaseModule],
  controllers: [MediationController],
  providers: [MediationService, OidcAccessGuard],
})
export class MediationModule {}

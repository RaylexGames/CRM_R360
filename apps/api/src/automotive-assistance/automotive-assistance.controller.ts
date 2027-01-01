import { FileInterceptor } from "@nestjs/platform-express";
import type { UploadedEvidence } from "../case-evidence/file-format.js";
import { BadRequestException, Body, Controller, Get, Header, Headers, HttpCode, Param, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { maxVehicleFileBytes, assistanceChangeSchema, assistanceIntakeSchema, assistanceReferenceSchema, assistanceRevisionSchema } from "@r360/shared";
import { z } from "zod";
import { OidcAccessGuard, type AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { AutomotiveAssistanceService } from "./automotive-assistance.service.js";

const uuid = z.uuid().transform((value) => value.toLowerCase());
const target = z.object({ tenantId: uuid, caseId: uuid });
const numericCursor = z.string().regex(/^\d{1,10}$/).transform(Number);
const pageQuery = z.object({
  referencia: assistanceReferenceSchema.optional(),
  antes: numericCursor.pipe(z.number().int().positive().max(2_147_483_647)).optional(),
});
const evidenceRevision = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().min(0).max(2_147_483_646));
const evidenceTarget = z.object({ tenantId: uuid, caseId: uuid });

type IdentityRequest = { identity: AuthenticatedIdentity };

function validated<T>(schema: z.ZodType<T>, input: unknown, message: string) {
  const result = schema.safeParse(input);
  if (!result.success) throw new BadRequestException(message);
  return result.data;
}

@ApiTags("Asistencia Legal Automovilística")
@ApiBearerAuth()
@UseGuards(OidcAccessGuard)

@Controller("cuentas/:tenantId/asistencia/expedientes")
export class AutomotiveAssistanceController {
  constructor(private readonly assistance: AutomotiveAssistanceService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  list(@Req() request: IdentityRequest, @Param("tenantId") tenant: string, @Query() filters: unknown) {
    const tenantId = validated(uuid, tenant, "Identificador de cuenta inválido.");
    const { referencia, antes } = validated(pageQuery, filters, "Revisa la referencia de búsqueda.");
    return this.assistance.list(tenantId, request.identity, { reference: referencia, before: antes });
  }

  @Post()
  @Header("Cache-Control", "no-store")
  create(@Req() request: IdentityRequest, @Param("tenantId") tenant: string, @Headers("idempotency-key") key: unknown, @Body() body: unknown) {
    const tenantId = validated(uuid, tenant, "Identificador de cuenta inválido.");
    const caseId = validated(uuid, key, "Identificador de guardado inválido.");
    const intake = validated(assistanceIntakeSchema, body, "Revisa los datos de recepción.");
    return this.assistance.create(tenantId, request.identity, caseId, intake);
  }

  @Get(":caseId")
  @Header("Cache-Control", "no-store")
  detail(@Req() request: IdentityRequest, @Param() path: unknown, @Query("antes") cursor: unknown) {
    const { tenantId, caseId } = validated(target, path, "Expediente inválido.");
    const before = validated(numericCursor.pipe(assistanceRevisionSchema).optional(), cursor, "Cursor inválido.");
    return this.assistance.detail(tenantId, request.identity, caseId, before);
  }

  @Post(":caseId/movimientos")
  @Header("Cache-Control", "no-store")
  @HttpCode(204)
  async apply(@Req() request: IdentityRequest, @Param() path: unknown, @Body() body: unknown) {
    const { tenantId, caseId } = validated(target, path, "Expediente inválido.");
    const { movement, revision } = validated(assistanceChangeSchema, body, "Revisa los datos del movimiento.");
    await this.assistance.apply(tenantId, request.identity, caseId, revision, movement);
  }
  @Post(":caseId/archivos")
  @Header("Cache-Control", "no-store")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: maxVehicleFileBytes, files: 1, fields: 1, fieldSize: 16 } }))
  upload(@Req() request: IdentityRequest, @Param() path: unknown, @Body("revision") input: unknown, @UploadedFile() file?: UploadedEvidence) {
    if (!file) throw new BadRequestException("Selecciona un archivo.");
    const { tenantId, caseId } = validated(evidenceTarget, path, "Expediente inválido.");
    return this.assistance.upload(tenantId, request.identity, caseId, validated(evidenceRevision, input, "Revisión inválida."), file);
  }

  @Get(":caseId/archivos/:fileId")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  download(@Req() request: IdentityRequest, @Param() path: unknown, @Param("fileId") id: string) {
    const { tenantId, caseId } = validated(evidenceTarget, path, "Expediente inválido.");
    return this.assistance.download(tenantId, request.identity, caseId, validated(uuid, id, "Archivo inválido."));
  }

}

import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  vehicleDocumentChecklistSchema,
  vehicleManagementCaptureSchema,
  vehicleManagementReferenceSchema,
  vehicleManagementSearchTextSchema,
  vehicleManagementOpeningDateSchema,
  vehicleManagementSearchSectionSchema,
  vehicleManagementTraySchema,
  vehicleAttachmentInputSchema,
  vehicleOperationActionSchema,
  maxVehicleFileBytes,
  vehicleRevisionSchema as revision,
} from "@r360/shared";
import { z } from "zod";
import { OidcAccessGuard, type AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { VehicleManagementAccessService } from "./vehicle-management-access.service.js";
import { VehicleOperationService } from "./vehicle-operation.service.js";

const uuid = z.uuid();
const correctionSchema = z.strictObject({
  revision,
  capture: vehicleManagementCaptureSchema,
});

const claimSchema = z.strictObject({ revision });
const releaseSchema = z.strictObject({ revision, reason: z.string().trim().min(1).max(500) });
const documentsSchema = z.strictObject({ revision, documents: vehicleDocumentChecklistSchema });
const operationSchema = z.strictObject({ revision, change: vehicleOperationActionSchema });
const casePath = z.object({ tenantId: uuid, caseId: uuid });

function validated<T>(schema: z.ZodType<T>, input: unknown, message: string): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new BadRequestException(message);
  return result.data;
}

@ApiTags("Gestoría Vehicular")
@ApiBearerAuth()
@UseGuards(OidcAccessGuard)
@Controller("cuentas/:tenantId/gestoria/capturas")
export class VehicleManagementController {
  constructor(
    private readonly access: VehicleManagementAccessService,
    private readonly operation: VehicleOperationService,
  ) {}

  @Get(":caseId/operacion")
  @Header("Cache-Control", "no-store")
  readOperation(@Req() request: { identity: AuthenticatedIdentity }, @Param() params: unknown) {
    const target = validated(casePath, params, "Identificador de cuenta o expediente inválido.");
    return this.operation.read(target, request.identity);
  }

  @Get(":caseId/operacion/historial")
  @Header("Cache-Control", "no-store")
  readOperationHistory(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param() params: unknown,
    @Query("antes") before: unknown,
  ) {
    const target = validated(casePath, params, "Identificador de cuenta o expediente inválido.");
    const cursor = validated(z.string().regex(/^\d{1,10}$/).transform(Number).pipe(revision), before, "Cursor de historial inválido.");
    return this.operation.history(target, request.identity, cursor);
  }

  @Post(":caseId/operacion")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  applyOperation(@Req() request: { identity: AuthenticatedIdentity }, @Param() params: unknown, @Body() input: unknown) {
    const target = validated(casePath, params, "Identificador de cuenta o expediente inválido.");
    const { revision: expectedRevision, change } = validated(operationSchema, input, "Revisa los datos de la operación.");
    return this.operation.apply(target, request.identity, expectedRevision, change);
  }

  @Post(":caseId/archivos")
  @Header("Cache-Control", "no-store")
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: maxVehicleFileBytes, files: 1, fields: 2, fieldSize: 128 } }))
  uploadFile(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param() params: unknown,
    @Body() input: unknown,
    @UploadedFile() file?: { originalname: string; buffer: Buffer },
  ) {
    if (!file) throw new BadRequestException("Selecciona un archivo.");
    const target = validated(casePath, params, "Identificador de cuenta o expediente inválido.");
    const { revision: expectedRevision, kind } = validated(vehicleAttachmentInputSchema, input, "Indica el tipo de archivo.");
    return this.operation.upload(target, request.identity, expectedRevision, kind, file);
  }

  @Get(":caseId/archivos/:fileId")
  @Header("Cache-Control", "no-store")
  @Header("X-Content-Type-Options", "nosniff")
  async downloadFile(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param() params: unknown,
    @Param("fileId") fileId: string,
  ) {
    const target = validated(casePath, params, "Identificador de cuenta o expediente inválido.");
    const id = validated(uuid, fileId, "Identificador de archivo inválido.");
    const file = await this.operation.download(target, request.identity, id);
    const extension = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }[file.mediaType];
    return new StreamableFile(file.content, {
      type: file.mediaType, length: file.content.length,
      disposition: `attachment; filename="r360-${id}.${extension ?? "bin"}"`,
    });
  }

  @Post()
  @Header("Cache-Control", "no-store")
  async create(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param("tenantId") tenantId: string,
    @Headers("idempotency-key") requestId: string | undefined,
    @Body() input: unknown,
  ) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    const key = validated(uuid, requestId, "Idempotency-Key debe contener un UUID.");
    const capture = validated(vehicleManagementCaptureSchema, input, "Revisa los datos de la captura.");
    const result = await this.access.createCapture(request.identity, accountId, key, capture);
    return result.vehicleManagementCapture;
  }

  @Get()
  @Header("Cache-Control", "no-store")
  list(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param("tenantId") tenantId: string,
    @Query("after") after: unknown,
    @Query("bandeja") tray: unknown,
    @Query("referencia") reference: unknown,
    @Query("buscar") search: unknown,
    @Query("grupo") section: unknown,
    @Query("fecha") openingDate: unknown,
  ) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    const cursor = validated(uuid.optional(), after, "El cursor debe ser un UUID.");
    const filter = {
      tray: validated(vehicleManagementTraySchema.optional(), tray, "Elige una bandeja válida."),
      reference: validated(vehicleManagementReferenceSchema.optional(), reference, "Escribe un folio o identificador válido."),
      search: validated(vehicleManagementSearchTextSchema.optional(), search, "Escribe entre 2 y 120 caracteres para buscar."),
      searchSection: validated(vehicleManagementSearchSectionSchema.optional(), section, "Elige un grupo de búsqueda válido."),
      openingDate: validated(vehicleManagementOpeningDateSchema.optional(), openingDate, "Indica una fecha de apertura válida."),
    };
    return this.access.listCaptures(request.identity, accountId, cursor, filter);
  }

  @Get("panel")
  @Header("Cache-Control", "no-store")
  dashboard(@Req() request: { identity: AuthenticatedIdentity }, @Param("tenantId") tenantId: string) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    return this.access.dashboard(request.identity, accountId);
  }

  @Get(":caseId")
  @Header("Cache-Control", "no-store")
  async find(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param("tenantId") tenantId: string,
    @Param("caseId") caseId: string,
  ) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    const id = validated(uuid, caseId, "El identificador de expediente debe ser un UUID.");
    const capture = await this.access.findCapture(request.identity, accountId, id);
    if (!capture) throw new NotFoundException("No se encontró la captura en esta cuenta.");
    return capture;
  }

  @Get(":caseId/historial")
  @Header("Cache-Control", "no-store")
  async history(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param("tenantId") tenantId: string,
    @Param("caseId") caseId: string,
  ) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    const id = validated(uuid, caseId, "El identificador de expediente debe ser un UUID.");
    const history = await this.access.assignmentHistory(request.identity, accountId, id);
    if (!history) throw new NotFoundException("No se encontró la captura en esta cuenta.");
    return history;
  }

  @Post(":caseId/tomar")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  claim(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param("tenantId") tenantId: string,
    @Param("caseId") caseId: string,
    @Body() input: unknown,
  ) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    const id = validated(uuid, caseId, "El identificador de expediente debe ser un UUID.");
    const { revision } = validated(claimSchema, input, "Indica la revisión de la bandeja.");
    return this.access.claimCapture(request.identity, accountId, id, revision);
  }

  @Post(":caseId/devolver")
  @HttpCode(204)
  @Header("Cache-Control", "no-store")
  release(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param("tenantId") tenantId: string,
    @Param("caseId") caseId: string,
    @Body() input: unknown,
  ) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    const id = validated(uuid, caseId, "El identificador de expediente debe ser un UUID.");
    const { revision, reason } = validated(releaseSchema, input, "Indica la revisión y el motivo de devolución.");
    return this.access.releaseCapture(request.identity, accountId, id, revision, reason);
  }

  @Patch(":caseId/documentos")
  @Header("Cache-Control", "no-store")
  saveDocuments(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param("tenantId") tenantId: string,
    @Param("caseId") caseId: string,
    @Body() input: unknown,
  ) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    const id = validated(uuid, caseId, "El identificador de expediente debe ser un UUID.");
    const { revision, documents } = validated(documentsSchema, input, "Revisa los documentos y sus observaciones.");
    return this.access.saveDocuments(request.identity, accountId, id, revision, documents);
  }

  @Patch(":caseId")
  @Header("Cache-Control", "no-store")
  correct(
    @Req() request: { identity: AuthenticatedIdentity },
    @Param("tenantId") tenantId: string,
    @Param("caseId") caseId: string,
    @Body() input: unknown,
  ) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    const id = validated(uuid, caseId, "El identificador de expediente debe ser un UUID.");
    const { revision, capture } = validated(correctionSchema, input, "Revisa la revisión y los datos de la captura.");
    return this.access.correctCapture(request.identity, accountId, id, revision, capture);
  }
}

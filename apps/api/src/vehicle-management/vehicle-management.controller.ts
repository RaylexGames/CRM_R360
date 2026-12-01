import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Headers,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { vehicleManagementCaptureSchema } from "@r360/shared";
import { z } from "zod";
import { OidcAccessGuard, type AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { VehicleManagementAccessService } from "./vehicle-management-access.service.js";

const uuid = z.uuid();
const correctionSchema = z.strictObject({
  revision: z.number().int().min(0).max(2_147_483_646),
  capture: vehicleManagementCaptureSchema,
});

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
  constructor(private readonly access: VehicleManagementAccessService) {}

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
  ) {
    const accountId = validated(uuid, tenantId, "El identificador de cuenta debe ser un UUID.");
    const cursor = validated(uuid.optional(), after, "El cursor debe ser un UUID.");
    return this.access.listCaptures(request.identity, accountId, cursor);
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

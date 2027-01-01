import { fileFormat, type UploadedEvidence } from "../case-evidence/file-format.js";
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, TenantPermission } from "@r360/database";
import {
  attachmentKinds, procedureStages, procedureTransitions, vehicleOperationActionSchema, vehicleOperationSchema, vehicleOperationHistorySchema,
  vehicleTransitionEvidence, vehicleTransitionRequiresReview,
  type ProcedureStage, type VehicleOperationAction,
} from "@r360/shared";
import { z } from "zod";
import type { AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { DatabaseService } from "../database.module.js";
import { VehicleManagementAccessService } from "./vehicle-management-access.service.js";

const stageList = z.array(z.enum(procedureStages));
type Target = { tenantId: string; caseId: string };
type FileKind = (typeof attachmentKinds)[number];
const lookup = (target: Target) => ({ tenantId_caseId: target });
const maxFiles = 30;
const eventPageSize = 50;

@Injectable()
export class VehicleOperationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly access: VehicleManagementAccessService,
  ) {}

  private async context(client: Prisma.TransactionClient, target: Target, actor: AuthenticatedIdentity) {
    const permissions = await this.access.assertPermission(actor, target.tenantId, TenantPermission.VEHICLE_CAPTURE_READ, client);
    const capture = await client.vehicleManagementCapture.findUnique({
      where: lookup(target),
      select: {
        ownerIssuer: true, ownerSubject: true, folio: true, entity: true,
        revision: true, procedures: true, procedureStages: true, closedAt: true, awaitingReview: true,
      },
    });
    const owns = capture?.ownerIssuer === actor.issuer && capture.ownerSubject === actor.subject;
    const canReview = permissions.includes(TenantPermission.VEHICLE_CAPTURE_REVIEW);
    if (!capture || (!owns && !(capture.awaitingReview && canReview))) {
      throw new NotFoundException("No se encontró el expediente.");
    }
    const canWork = owns && permissions.includes(TenantPermission.VEHICLE_CAPTURE_EDIT);
    const canClose = owns && permissions.includes(TenantPermission.VEHICLE_CAPTURE_CLOSE);
    const stages = stageList.parse(capture.procedureStages);
    return { capture, owns, canWork, canReview, canClose, stages };
  }

  async read(target: Target, actor: AuthenticatedIdentity) {
    return this.database.client.$transaction(async (client) => {
      const { capture, owns, canWork, canReview, canClose, stages } = await this.context(client, target, actor);
      const [files, history, balance] = await Promise.all([
        client.vehicleOperationFile.findMany({
          where: { ...target, ...(owns ? {} : { kind: "resultado" }) },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: { id: true, kind: true, name: true, size: true, createdAt: true },
        }),
        this.historyPage(client, target, actor, owns),
        owns ? client.vehicleOperationEvent.findFirst({
          where: { ...target, payload: { path: ["kind"], equals: "saldo" } },
          orderBy: { revision: "desc" },
          select: { payload: true },
        }) : null,
      ]);
      return vehicleOperationSchema.parse({
        revision: capture.revision,
        folio: capture.folio,
        entity: capture.entity,
        closedAt: capture.closedAt?.toISOString() ?? null,
        procedures: capture.procedures.map((name, index) => ({ name, stage: stages[index] ?? "Recibido" })),
        files: files.map(({ createdAt, ...file }) => ({ ...file, date: createdAt.toISOString() })),
        ...history,
        reportedBalanceCents: z.object({ amountCents: z.number() }).safeParse(balance?.payload).data?.amountCents ?? null,
        canWork, canReview, canClose,
      });
    }, { isolationLevel: "RepeatableRead" });
  }

  history(target: Target, actor: AuthenticatedIdentity, before: number) {
    return this.database.client.$transaction(async (client) => {
      const { owns } = await this.context(client, target, actor);
      return this.historyPage(client, target, actor, owns, before);
    }, { isolationLevel: "RepeatableRead" });
  }

  async apply(target: Target, actor: AuthenticatedIdentity, revision: number, action: VehicleOperationAction) {
    return this.database.client.$transaction(async (client) => {
      const { capture, canWork, canReview, canClose, stages } = await this.context(client, target, actor);
      if (capture.revision !== revision) throw new ConflictException("Vuelve a abrir el expediente para consultar su versión actual.");
      if (capture.closedAt && action.action !== "reabrir") throw new ConflictException("El expediente está concluido.");

      const nextStages: ProcedureStage[] = capture.procedures.map((_, index) => stages[index] ?? "Recibido");
      const changes: Prisma.VehicleManagementCaptureUpdateManyMutationInput = {};
      if (action.action === "estado") {
        const current = nextStages[action.index];
        const options: readonly ProcedureStage[] = current ? procedureTransitions[current] : [];
        if (!options.includes(action.stage)) throw new ConflictException("El trámite no admite ese cambio de estado.");
        const review = vehicleTransitionRequiresReview(current, action.stage);
        if (review ? !canReview || (current !== "En revisión" && !canWork) : !canWork) throw new ForbiddenException();
        const evidenceKind = vehicleTransitionEvidence(action.stage);
        if (evidenceKind && !action.attachmentId) throw new BadRequestException("Adjunta la evidencia para registrar este cambio.");
        await this.checkEvidence(client, target, action.attachmentId, evidenceKind ?? (canWork ? undefined : "resultado"));
        nextStages[action.index] = action.stage;
        changes.procedureStages = nextStages;
        changes.awaitingReview = nextStages.includes("En revisión");
      } else if (action.action === "movimiento") {
        if (!canWork) throw new ForbiddenException();
        if (action.kind !== "saldo" && action.amountCents === 0) throw new BadRequestException("Indica un importe mayor a cero.");
        if (["pago", "anticipo"].includes(action.kind) && !action.method) throw new BadRequestException("Indica el método de pago.");
        if (action.kind === "factura" && !action.reference) throw new BadRequestException("Indica la referencia de la factura.");
        const kind = action.kind === "factura" ? "factura_servicio" : action.kind === "pago" ? "deposito" : undefined;
        await this.checkEvidence(client, target, action.attachmentId, kind);
      } else if (action.action === "comprobar_derechos" || action.action === "factura_cliente" || action.action === "honorarios_proveedor") {
        if (!canWork) throw new ForbiddenException();
        await this.checkEvidence(client, target, action.attachmentId, action.action === "comprobar_derechos" ? "deposito" : "factura_servicio");
      } else if (action.action === "actualizar_comprobacion" || action.action === "registrar_pago_factura") {
        if (!canWork) throw new ForbiddenException();
        const original = await client.vehicleOperationEvent.findFirst({
          where: { ...target, id: action.entryId }, select: { payload: true },
        });
        const entry = vehicleOperationActionSchema.safeParse(original?.payload).data;
        const validEntry = action.action === "actualizar_comprobacion" ? entry?.action === "comprobar_derechos" :
          entry?.action === "factura_cliente" || entry?.action === "honorarios_proveedor";
        if (!entry || !validEntry || !("date" in entry)) throw new BadRequestException("Selecciona un registro de este expediente.");
        if (action.date < entry.date) throw new BadRequestException("La fecha debe ser posterior o igual a la del registro original.");
        if (action.action === "registrar_pago_factura") {
          const payment = await client.vehicleOperationEvent.findFirst({
            where: { ...target, AND: [
              { payload: { path: ["action"], equals: action.action } },
              { payload: { path: ["entryId"], equals: action.entryId } },
            ] },
            select: { id: true },
          });
          if (payment || ("paidOn" in entry && entry.paidOn)) throw new ConflictException("Esta factura ya tiene fecha de pago.");
        }
        await this.checkEvidence(client, target, action.attachmentId, "deposito");
      } else {
        if (!canClose) throw new ForbiddenException();
        if (action.action === "concluir") {
          if (nextStages.length === 0 || nextStages.some((stage) => stage !== "Entregado" && stage !== "Cancelado")) {
            throw new ConflictException("Hay trámites pendientes de entrega o cancelación.");
          }
          changes.closedAt = new Date();
        } else {
          if (!capture.closedAt) throw new ConflictException("Solo puedes reabrir un expediente concluido.");
          if (action.index !== undefined) {
            if (!nextStages[action.index]) throw new BadRequestException("El trámite seleccionado no existe.");
            nextStages[action.index] = "En proceso";
            changes.procedureStages = nextStages;
          }
          changes.closedAt = null;
        }
      }

      await this.advanceRevision(client, target, revision, changes);
      await client.vehicleOperationEvent.create({
        data: { ...target, actorIssuer: actor.issuer, actorSubject: actor.subject, payload: action, revision: revision + 1 },
      });
      return { revision: revision + 1 };
    });
  }

  private async historyPage(client: Prisma.TransactionClient, target: Target, actor: AuthenticatedIdentity, owns: boolean, before?: number) {
    const rows = await client.vehicleOperationEvent.findMany({
      where: { ...target, revision: { lt: before }, ...(owns ? {} : { payload: { path: ["action"], equals: "estado" } }) },
      orderBy: { revision: "desc" },
      take: eventPageSize + 1,
    });
    const page = rows.slice(0, eventPageSize);
    return vehicleOperationHistorySchema.parse({
      events: page.map((event) => ({
        id: event.id, date: event.createdAt.toISOString(),
        ownAction: event.actorIssuer === actor.issuer && event.actorSubject === actor.subject,
        data: event.payload,
      })),
      nextBefore: rows.length > eventPageSize ? page.at(-1)?.revision : null,
    });
  }

  async upload(target: Target, actor: AuthenticatedIdentity, revision: number, kind: FileKind, file: UploadedEvidence) {
    const { mediaType, extension } = fileFormat(file);
    // El nombre se usa únicamente como etiqueta. La descarga usa un nombre generado.
    const name = file.originalname.split(/[\\/]/).at(-1)?.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 160) || `archivo.${extension}`;
    return this.database.client.$transaction(async (client) => {
      const { capture, canWork } = await this.context(client, target, actor);
      if (!canWork) throw new ForbiddenException();
      if (capture.closedAt || capture.revision !== revision) throw new ConflictException("El expediente cambió o está concluido.");
      await this.advanceRevision(client, target, revision, {});
      if (await client.vehicleOperationFile.count({ where: target }) >= maxFiles) {
        throw new ConflictException("El expediente admite hasta 30 archivos.");
      }
      const { id } = await client.vehicleOperationFile.create({
        data: { ...target, kind, name, mediaType, size: file.buffer.length, content: new Uint8Array(file.buffer) },
        select: { id: true },
      });
      await client.vehicleOperationEvent.create({
        data: {
          ...target, actorIssuer: actor.issuer, actorSubject: actor.subject, revision: revision + 1,
          payload: { action: "archivo", kind, attachmentId: id, name },
        },
      });
      return { id, revision: revision + 1 };
    });
  }

  download(target: Target, actor: AuthenticatedIdentity, id: string) {
    return this.database.client.$transaction(async (client) => {
      const { owns } = await this.context(client, target, actor);
      const file = await client.vehicleOperationFile.findFirst({
        where: { ...target, id, ...(owns ? {} : { kind: "resultado" }) },
        select: { mediaType: true, content: true },
      });
      if (!file) throw new NotFoundException("No se encontró el archivo.");
      return file;
    }, { isolationLevel: "RepeatableRead" });
  }

  private async checkEvidence(client: Prisma.TransactionClient, where: Target, id?: string, kind?: FileKind) {
    if (!id) return;
    const evidence = await client.vehicleOperationFile.findFirst({ where: { ...where, id, kind }, select: { id: true } });
    if (!evidence) throw new BadRequestException("El comprobante no corresponde al expediente o al tipo de movimiento.");
  }

  private async advanceRevision(client: Prisma.TransactionClient, target: Target, revision: number, changes: Prisma.VehicleManagementCaptureUpdateManyMutationInput) {
    const changed = await client.vehicleManagementCapture.updateMany({
      where: { ...target, revision },
      data: { ...changes, revision: { increment: 1 } },
    });
    if (!changed.count) throw new ConflictException("El expediente cambió. Ábrelo de nuevo antes de continuar.");
  }
}

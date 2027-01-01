import { randomUUID } from "node:crypto";
import { BadRequestException, ConflictException, NotFoundException, StreamableFile } from "@nestjs/common";
import type { Prisma } from "@r360/database";
import type { AuthenticatedIdentity } from "../auth/oidc-access.guard.js";
import { fileFormat, type UploadedEvidence } from "./file-format.js";

type Target = { tenantId: string; caseId: string };
export const evidenceList = {
  orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  select: { id: true, name: true, size: true },
  take: 30,
} satisfies Prisma.CaseEvidenceFindManyArgs;

export async function storeEvidence(tx: Prisma.TransactionClient, target: Target, actor: AuthenticatedIdentity, file: UploadedEvidence) {
  const { mediaType, extension } = fileFormat(file);
  if (await tx.caseEvidence.count({ where: target }) >= evidenceList.take) {
    throw new ConflictException("El expediente admite hasta 30 archivos.");
  }
  const name = file.originalname.split(/[\\/]/).at(-1)?.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 160) || `archivo.${extension}`;
  return tx.caseEvidence.create({
    data: {
      ...target, id: randomUUID(), name, mediaType, content: new Uint8Array(file.buffer), size: file.buffer.length,
      actorIssuer: actor.issuer, actorSubject: actor.subject,
    },
    select: evidenceList.select,
  });
}

export async function requireEvidence(tx: Prisma.TransactionClient, target: Target, id: string) {
  const file = await tx.caseEvidence.findUnique({ where: { tenantId_caseId_id: { ...target, id } }, select: { id: true } });
  if (!file) throw new BadRequestException("La constancia seleccionada debe pertenecer a este expediente.");
}

export async function streamEvidence(tx: Prisma.TransactionClient, target: Target, id: string) {
  const file = await tx.caseEvidence.findUnique({ where: { tenantId_caseId_id: { ...target, id } } });
  if (!file) throw new NotFoundException("No se encontró el archivo.");
  const extension = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }[file.mediaType];
  return new StreamableFile(file.content, {
    type: file.mediaType, length: file.size, disposition: `attachment; filename="r360-${id}.${extension ?? "bin"}"`,
  });
}

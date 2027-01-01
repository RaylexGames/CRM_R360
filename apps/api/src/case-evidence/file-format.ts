import { BadRequestException } from "@nestjs/common";
import { maxVehicleFileBytes } from "@r360/shared";

export type UploadedEvidence = { originalname: string; buffer: Buffer };

export function fileFormat(file: UploadedEvidence) {
  const content = file.buffer;
  if (content.length < 8 || content.length > maxVehicleFileBytes) throw new BadRequestException("El archivo debe pesar hasta 5 MB.");
  if (content.subarray(0, 5).toString("ascii") === "%PDF-") return { mediaType: "application/pdf", extension: "pdf" };
  if (content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff) return { mediaType: "image/jpeg", extension: "jpg" };
  if (content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return { mediaType: "image/png", extension: "png" };
  throw new BadRequestException("Sube un PDF, JPG o PNG.");
}

type FieldType = "text" | "email" | "tel" | "date" | "textarea" | "entity";

export type Field = { key: string; label: string; max?: number; required?: boolean; type?: FieldType };

export const accident: Field[] = [
  { key: "incidentNumber", label: "Número de siniestro", max: 30, required: true },
  { key: "incidentDate", label: "Fecha del siniestro", type: "date" },
  { key: "claimFiledOn", label: "Fecha inicial de demanda", type: "date" },
  { key: "referenceKey", label: "Clave", max: 20 },
  { key: "entity", label: "Entidad", type: "entity", required: true },
  { key: "municipality", label: "Municipio o alcaldía", max: 100 },
];

export const people: Field[] = [
  { key: "insuredName", label: "Nombre del asegurado", max: 150, required: true },
  { key: "driverName", label: "Nombre del conductor", max: 150 },
  { key: "insuredAddress", label: "Domicilio del asegurado", max: 250 },
  { key: "insuredPhone", label: "Teléfono del asegurado", max: 15, type: "tel" },
  { key: "driverPhone", label: "Teléfono del conductor", max: 15, type: "tel" },
  { key: "insuredEmail", label: "Correo del asegurado", max: 254, type: "email" },
  { key: "reporterName", label: "Quién reporta", max: 150 },
];

export const vehicle: Field[] = [
  { key: "brand", label: "Marca", max: 120 },
  { key: "model", label: "Modelo", max: 120 },
  { key: "kind", label: "Tipo", max: 120 },
  { key: "plate", label: "Placas", max: 10 },
  { key: "vin", label: "Serie o VIN", max: 17 },
];

export const thirdParty: Field[] = [
  { key: "name", label: "Nombre del tercero", max: 150 },
  { key: "address", label: "Domicilio del tercero", max: 250 },
  { key: "phone", label: "Teléfono del tercero", max: 15, type: "tel" },
  { key: "email", label: "Correo del tercero", max: 254, type: "email" },
  { key: "rfc", label: "RFC del tercero", max: 13 },
  { key: "curp", label: "CURP del tercero", max: 18 },
];

export const observations: Field[] = [
  { key: "analysis", label: "Análisis del trámite", max: 4000, type: "textarea" },
  { key: "preliminaryOpinion", label: "Dictamen preliminar", max: 4000, type: "textarea" },
];

export const card = "rounded-xl border border-slate-200 bg-white p-4 sm:p-6";
export const field = "mt-1 block w-full rounded-lg border border-slate-400 bg-white px-3 py-2";

export const mediationStageLabels = {
  abierto: "Abierto", asignado: "Abogado asignado", conciliado: "Conciliación registrada", con_vobo: "Convenio autorizado",
  firmado: "Convenio firmado", registrado: "Listo para entrega", concluido: "Concluido", sin_convenio: "Cerrado sin convenio",
} as const;

import { describe, expect, it } from "vitest";
import {
  vehicleManagementPhoneSchema,
  vehicleManagementProceduresSchema,
  vehicleManagementVehicleSchema,
  vehicleProcedureTypes,
} from "./vehicle-management.js";

describe("validaciones de captura de Gestoría Vehicular", () => {
  it("valida diez dígitos y conserva ceros iniciales", () => {
    expect(vehicleManagementPhoneSchema.parse("0000000001")).toBe("0000000001");
    expect(vehicleManagementPhoneSchema.safeParse("000000001").success).toBe(false);
    expect(vehicleManagementPhoneSchema.safeParse("00000000001").success).toBe(false);
    expect(vehicleManagementPhoneSchema.safeParse("000000000X").success).toBe(false);
  });

  it("admite de uno a seis trámites del catálogo", () => {
    for (const count of [1, 6]) {
      const selected = vehicleProcedureTypes.slice(0, count);
      expect(vehicleManagementProceduresSchema.parse(selected)).toEqual(selected);
    }

    expect(vehicleManagementProceduresSchema.safeParse([]).success).toBe(false);
    expect(vehicleManagementProceduresSchema.safeParse(vehicleProcedureTypes.slice(0, 7)).success).toBe(false);
    expect(vehicleManagementProceduresSchema.safeParse(["Trámite fuera del catálogo"]).success).toBe(false);
  });

  it("exige serie o VIN y permite omitir la placa", () => {
    expect(vehicleManagementVehicleSchema.parse({ vin: "  SERIE-SINTETICA  " })).toEqual({ vin: "SERIE-SINTETICA" });
    expect(vehicleManagementVehicleSchema.safeParse({ vin: " " }).success).toBe(false);
    expect(vehicleManagementVehicleSchema.safeParse({ plate: "PRUEBA" }).success).toBe(false);
  });
});

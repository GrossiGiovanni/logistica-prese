import { describe, expect, it } from "vitest";
import { warehouseForBranchCode, warehouseParam, DEFAULT_WAREHOUSE } from "./warehouse";

describe("magazzino di partenza/rientro per filiale", () => {
  it("Milano parte da San Giuliano Milanese", () => {
    const w = warehouseForBranchCode("MI");
    expect(w.address).toContain("San Giuliano Milanese");
    expect(warehouseParam(w)).toBe("45.3839047,9.2535401");
  });

  it("Torino parte dal magazzino di Cebrosa (Str. della Merla 43)", () => {
    const w = warehouseForBranchCode("TO");
    expect(w.address).toContain("Strada della Merla 43");
    expect(w.address).toContain("Cebrosa");
    expect(w.coords.lat).toBeCloseTo(45.1415, 3);
    expect(w.coords.lng).toBeCloseTo(7.7381, 3);
  });

  it("i due magazzini sono diversi", () => {
    expect(warehouseParam(warehouseForBranchCode("TO"))).not.toBe(warehouseParam(warehouseForBranchCode("MI")));
  });

  it("filiale sconosciuta o mancante → magazzino predefinito (Milano), mai un errore", () => {
    expect(warehouseForBranchCode("XX")).toBe(DEFAULT_WAREHOUSE);
    expect(warehouseForBranchCode(null)).toBe(DEFAULT_WAREHOUSE);
    expect(warehouseForBranchCode("to")).toBe(warehouseForBranchCode("TO"));
  });
});

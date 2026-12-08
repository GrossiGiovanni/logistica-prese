import { describe, it, expect } from "vitest";
import { dailyRouteKpis } from "./daily-kpi";

const r = (vehicleId: string | null, stops: number, type: "BILICO" | "MOTRICE" = "BILICO") => ({
  vehicleId,
  vehicle: vehicleId ? { vehicleType: type } : null,
  stops: Array.from({ length: stops }, () => ({})),
});

describe("dailyRouteKpis", () => {
  it("i giri vuoti (es. giri automatici non usati) non contano", () => {
    expect(dailyRouteKpis([r("a", 0), r("b", 0)])).toEqual({ routesCount: 0, vehiclesUsed: 0, motriciUsed: 0 });
  });
  it("conta giri con fermate e mezzi distinti", () => {
    expect(dailyRouteKpis([r("a", 2), r("a", 1), r("m", 1, "MOTRICE"), r("m", 3, "MOTRICE"), r(null, 1), r("b", 0)])).toEqual({
      routesCount: 5,
      vehiclesUsed: 2,
      motriciUsed: 1,
    });
  });
});

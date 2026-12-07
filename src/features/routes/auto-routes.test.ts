import { describe, it, expect } from "vitest";
import { isAutoRouteDay, planAutoRoutes } from "./auto-routes";

describe("isAutoRouteDay", () => {
  const today = "2026-12-07"; // lunedì

  it("vale per oggi e i giorni feriali futuri entro la finestra", () => {
    expect(isAutoRouteDay("2026-12-07", today)).toBe(true);
    expect(isAutoRouteDay("2026-12-09", today)).toBe(true); // mercoledì
    expect(isAutoRouteDay("2026-12-11", today)).toBe(true); // venerdì
  });

  it("esclude il passato (lo storico non si tocca)", () => {
    expect(isAutoRouteDay("2026-12-04", today)).toBe(false);
  });

  it("esclude sabato e domenica", () => {
    expect(isAutoRouteDay("2026-12-12", today)).toBe(false);
    expect(isAutoRouteDay("2026-12-13", today)).toBe(false);
  });

  it("esclude le date troppo lontane", () => {
    expect(isAutoRouteDay("2026-12-21", today)).toBe(true); // +14
    expect(isAutoRouteDay("2026-12-22", today)).toBe(false); // +15
  });

  it("rifiuta date non valide", () => {
    expect(isAutoRouteDay("ciao", today)).toBe(false);
  });
});

describe("planAutoRoutes", () => {
  const drivers = [
    { id: "a", defaultVehicleId: "va" },
    { id: "b", defaultVehicleId: null },
  ];

  it("un giro di mattina e uno di pomeriggio per ogni autista, col suo mezzo", () => {
    expect(planAutoRoutes(drivers, [])).toEqual([
      { driverId: "a", vehicleId: "va", shift: "MORNING" },
      { driverId: "a", vehicleId: "va", shift: "AFTERNOON" },
      { driverId: "b", vehicleId: null, shift: "MORNING" },
      { driverId: "b", vehicleId: null, shift: "AFTERNOON" },
    ]);
  });

  it("non duplica una fascia che l'autista ha già", () => {
    expect(planAutoRoutes(drivers, [{ driverId: "a", shift: "MORNING" }])).toEqual([
      { driverId: "a", vehicleId: "va", shift: "AFTERNOON" },
      { driverId: "b", vehicleId: null, shift: "MORNING" },
      { driverId: "b", vehicleId: null, shift: "AFTERNOON" },
    ]);
  });

  it("un giro di giornata intera copre entrambe le fasce", () => {
    expect(planAutoRoutes(drivers, [{ driverId: "b", shift: "FULL_DAY" }])).toEqual([
      { driverId: "a", vehicleId: "va", shift: "MORNING" },
      { driverId: "a", vehicleId: "va", shift: "AFTERNOON" },
    ]);
  });

  it("i giri senza autista non contano", () => {
    expect(planAutoRoutes([drivers[0]], [{ driverId: null, shift: "MORNING" }])).toHaveLength(2);
  });
});

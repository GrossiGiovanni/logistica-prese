import { describe, it, expect } from "vitest";
import { recurringToCreate, isRecurringWindowDay } from "./select";

const monge = { id: "r1", customerId: "monge", addressId: "a1" };
const iveco = { id: "r2", customerId: "iveco", addressId: "a2" };

describe("recurringToCreate", () => {
  it("crea le prese fisse che mancano nella giornata", () => {
    expect(recurringToCreate([monge, iveco], [])).toEqual([monge, iveco]);
  });
  it("non duplica una presa fissa già generata", () => {
    expect(recurringToCreate([monge, iveco], [{ recurringPickupId: "r1", customerId: "monge", addressId: "a1" }])).toEqual([iveco]);
  });
  it("salta il cliente se quel giorno ha già una presa allo stesso indirizzo (inserita a mano)", () => {
    expect(recurringToCreate([monge, iveco], [{ recurringPickupId: null, customerId: "monge", addressId: "a1" }])).toEqual([iveco]);
  });
  it("una presa dello stesso cliente ma a un altro indirizzo non blocca", () => {
    expect(recurringToCreate([monge], [{ recurringPickupId: null, customerId: "monge", addressId: "altro" }])).toEqual([monge]);
  });
});

describe("isRecurringWindowDay", () => {
  const today = "2026-12-08";
  it("da oggi a +14 giorni", () => {
    expect(isRecurringWindowDay("2026-12-08", today)).toBe(true);
    expect(isRecurringWindowDay("2026-12-22", today)).toBe(true);
    expect(isRecurringWindowDay("2026-12-23", today)).toBe(false);
  });
  it("mai nel passato (lo storico non si tocca)", () => {
    expect(isRecurringWindowDay("2026-12-07", today)).toBe(false);
    expect(isRecurringWindowDay("non-data", today)).toBe(false);
  });
});

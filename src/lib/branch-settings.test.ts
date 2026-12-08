import { describe, it, expect } from "vitest";
import { branchSettings, pickupDriverNotes } from "./branch-settings";

describe("branchSettings", () => {
  it("Torino: note interne agli autisti e prese fisse attive", () => {
    expect(branchSettings("TO")).toEqual({ driverSeesInternalNotes: true, recurringPickups: true, showCosts: false });
    expect(branchSettings("to").recurringPickups).toBe(true);
  });
  it("Milano e filiali sconosciute: comportamento invariato", () => {
    expect(branchSettings("MI")).toEqual({ driverSeesInternalNotes: false, recurringPickups: false, showCosts: true });
    expect(branchSettings(null)).toEqual({ driverSeesInternalNotes: false, recurringPickups: false, showCosts: true });
  });
});

describe("pickupDriverNotes", () => {
  const p = { rawNotes: "TASSATIVA 18/12", internalNotes: "Passare dall'ufficio" };
  it("solo le note operative se le interne non vanno all'autista", () => {
    expect(pickupDriverNotes(p, false)).toEqual(["TASSATIVA 18/12"]);
  });
  it("note operative + interne quando la filiale lo prevede", () => {
    expect(pickupDriverNotes(p, true)).toEqual(["TASSATIVA 18/12", "Passare dall'ufficio"]);
  });
  it("scarta le note tecniche dell'import AS400 e i valori vuoti", () => {
    expect(pickupDriverNotes({ rawNotes: "  ", internalNotes: "Import AS400: prese.xlsx" }, true)).toEqual([]);
    expect(pickupDriverNotes({ rawNotes: null, internalNotes: null }, true)).toEqual([]);
  });
});

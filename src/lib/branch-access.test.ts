import { describe, it, expect } from "vitest";
import { allowedBranches, resolveCurrentBranch, normalizeEmail } from "./branch-access";

const MI = { id: "mi", name: "Milano", code: "MI" };
const TO = { id: "to", name: "Torino", code: "TO" };
const all = [MI, TO];

describe("allowedBranches", () => {
  it("utente senza restrizioni: tutte le filiali", () => {
    expect(allowedBranches(all, { kind: "user", grants: [] })).toEqual([MI, TO]);
  });
  it("utente limitato a Torino: solo Torino", () => {
    expect(allowedBranches(all, { kind: "user", grants: [{ branchId: "to" }] })).toEqual([TO]);
  });
  it("una filiale disattivata non torna anche se concessa", () => {
    expect(allowedBranches([MI], { kind: "user", grants: [{ branchId: "to" }] })).toEqual([]);
  });
  it("accesso attivo ma utente non riconosciuto: nessuna filiale (mai aperto per errore)", () => {
    expect(allowedBranches(all, { kind: "anonymous" })).toEqual([]);
  });
  it("sviluppo locale senza autenticazione configurata: tutte", () => {
    expect(allowedBranches(all, { kind: "no-auth" })).toEqual([MI, TO]);
  });
});

describe("resolveCurrentBranch", () => {
  it("usa la filiale del cookie se consentita", () => {
    expect(resolveCurrentBranch("to", [MI, TO])).toEqual(TO);
  });
  it("ignora un cookie verso una filiale non consentita", () => {
    expect(resolveCurrentBranch("mi", [TO])).toEqual(TO); // unica consentita
    expect(resolveCurrentBranch("altro", [MI, TO])).toBeNull(); // va scelta
  });
  it("con una sola filiale consentita la apre anche senza cookie", () => {
    expect(resolveCurrentBranch(undefined, [MI])).toEqual(MI);
  });
  it("senza cookie e con più filiali: va scelta", () => {
    expect(resolveCurrentBranch(undefined, [MI, TO])).toBeNull();
  });
  it("nessuna filiale consentita: null", () => {
    expect(resolveCurrentBranch("mi", [])).toBeNull();
  });
});

describe("normalizeEmail", () => {
  it("minuscolo e senza spazi", () => {
    expect(normalizeEmail("  Utente.Prova@Example.COM ")).toBe("utente.prova@example.com");
  });
});

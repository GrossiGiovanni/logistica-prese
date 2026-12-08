import { describe, it, expect } from "vitest";
import { buildWhatsappMessage, type WhatsappRoute } from "./whatsapp-message";

const base: WhatsappRoute = {
  routeDate: new Date("2026-12-09T00:00:00Z"),
  shift: "MORNING",
  km: 120,
  departureTime: null,
  notes: null,
  trailerPlate: null,
  driver: { name: "ALEX" },
  vehicle: { name: "BILICO GR046LE" },
  stops: [
    {
      pickup: {
        pickupNumber: "1",
        pallets: 4,
        timeWindow: "MORNING",
        rawNotes: "TASSATIVA",
        internalNotes: "Passare dall'ufficio",
        customer: { name: "ACME" },
        address: { street: "Via Roma 1", city: "Torino", province: "TO" },
      },
      reso: null,
    },
  ],
};
const WH = "Strada della Merla 43, Cebrosa";

describe("buildWhatsappMessage", () => {
  it("senza i nuovi dati il messaggio resta quello di prima", () => {
    const msg = buildWhatsappMessage(base, WH);
    expect(msg).not.toMatch(/Semirimorchio|Ora partenza|Note giro|Passare/);
    expect(msg).toContain("   Note: TASSATIVA");
  });

  it("riporta semirimorchio, ora di partenza e note del giro", () => {
    const msg = buildWhatsappMessage({ ...base, trailerPlate: "XA123BC", departureTime: "07:00", notes: "Rientro entro le 13" }, WH);
    const lines = msg.split("\n");
    expect(lines).toContain("Semirimorchio: XA123BC");
    expect(lines).toContain(`Partenza: ${WH} - ore 07:00`);
    expect(lines).toContain("Note giro: Rientro entro le 13");
  });

  it("include le note interne della presa quando richiesto (Torino)", () => {
    const msg = buildWhatsappMessage(base, WH, { includeInternalNotes: true });
    expect(msg).toContain("   Note: TASSATIVA - Passare dall'ufficio");
  });
});

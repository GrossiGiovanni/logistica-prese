import { describe, it, expect } from "vitest";
import { buildPrintStops, type PrintStopInput } from "./print-sheet";

const address = { street: "Via Roma 1", city: "Torino", province: "TO", postalCode: "10100", notes: null };

function pickup(over: Partial<NonNullable<PrintStopInput["pickup"]>> = {}): PrintStopInput {
  return {
    pickup: {
      pickupNumber: "2026 13 1",
      timeWindow: "MORNING",
      timeFrom: null,
      timeTo: null,
      pallets: 3,
      colli: null,
      requiresTailLift: false,
      rawNotes: null,
      customer: { name: "ACME SRL", phone: "011 123456" },
      address,
      ...over,
    },
    reso: null,
  };
}

describe("buildPrintStops", () => {
  it("riga di ritiro con numero, cliente, telefono, indirizzo, fascia e pallet", () => {
    expect(buildPrintStops([pickup()])).toEqual([
      {
        n: 1,
        kind: "Ritiro",
        number: "2026 13 1",
        customer: "ACME SRL",
        phone: "011 123456",
        address: "Via Roma 1, 10100 Torino (TO)",
        time: "Mattina",
        quantity: "3 pallet",
        notes: "",
      },
    ]);
  });

  it("orario preciso: mostra la fascia oraria", () => {
    const [row] = buildPrintStops([pickup({ timeWindow: "SPECIFIC", timeFrom: "08:00", timeTo: "10:00" })]);
    expect(row.time).toBe("08:00–10:00");
  });

  it("orario preciso con un solo estremo", () => {
    const [row] = buildPrintStops([pickup({ timeWindow: "SPECIFIC", timeFrom: "14:00" })]);
    expect(row.time).toBe("dalle 14:00");
  });

  it("quantità con colli e note con sponda idraulica e note indirizzo", () => {
    const [row] = buildPrintStops([
      pickup({ colli: 12, requiresTailLift: true, rawNotes: "Chiamare prima", address: { ...address, notes: "Cancello blu" } }),
    ]);
    expect(row.quantity).toBe("3 pallet · 12 colli");
    expect(row.notes).toBe("Sponda idraulica · Chiamare prima · Cancello blu");
  });

  it("riga di reso, anche senza indirizzo, numerata in sequenza", () => {
    const rows = buildPrintStops([
      pickup(),
      {
        pickup: null,
        reso: {
          distintaNumber: "D-9",
          resiCount: 2,
          pallets: 1,
          colli: null,
          notes: "Consegna al magazzino",
          customer: { name: "BETA SPA", phone: null },
          address: null,
        },
      },
    ]);
    expect(rows[1]).toEqual({
      n: 2,
      kind: "Reso",
      number: "D-9",
      customer: "BETA SPA",
      phone: "",
      address: "",
      time: "",
      quantity: "2 resi · 1 pallet",
      notes: "Consegna al magazzino",
    });
  });

  it("salta le fermate vuote senza perdere la numerazione", () => {
    const rows = buildPrintStops([{ pickup: null, reso: null }, pickup()]);
    expect(rows).toHaveLength(1);
    expect(rows[0].n).toBe(1);
  });
});

describe("buildPrintStops - note interne", () => {
  const withInternal = pickup({ rawNotes: "Chiamare prima", internalNotes: "Passare dall'ufficio" });
  it("di default non mostra le note interne", () => {
    expect(buildPrintStops([withInternal])[0].notes).toBe("Chiamare prima");
  });
  it("le mostra quando la filiale lo prevede (Torino), scartando quelle dell'import", () => {
    expect(buildPrintStops([withInternal], { includeInternalNotes: true })[0].notes).toBe(
      "Chiamare prima · Passare dall'ufficio",
    );
    const imported = pickup({ rawNotes: null, internalNotes: "Import AS400: prese.xlsx" });
    expect(buildPrintStops([imported], { includeInternalNotes: true })[0].notes).toBe("");
  });
});

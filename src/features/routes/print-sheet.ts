// Foglio di viaggio stampabile del giro (per gli autisti senza WhatsApp).
// Modulo puro: trasforma le fermate del giro nelle righe della tabella.
import type { TimeWindow } from "@prisma/client";
import { timeWindowLabels } from "@/lib/labels";
import { pickupDriverNotes } from "@/lib/branch-settings";

type PrintAddress = {
  street: string;
  city: string;
  province: string;
  postalCode: string | null;
  notes: string | null;
};

export type PrintStopInput = {
  pickup: {
    pickupNumber: string | null;
    timeWindow: TimeWindow;
    timeFrom: string | null;
    timeTo: string | null;
    pallets: number | null;
    colli: number | null;
    requiresTailLift: boolean;
    rawNotes: string | null;
    internalNotes?: string | null;
    customer: { name: string; phone: string | null };
    address: PrintAddress;
  } | null;
  reso: {
    distintaNumber: string | null;
    resiCount: number | null;
    pallets: number | null;
    colli: number | null;
    notes: string | null;
    customer: { name: string; phone: string | null };
    address: PrintAddress | null;
  } | null;
};

export type PrintStopRow = {
  n: number;
  kind: "Ritiro" | "Reso";
  number: string;
  customer: string;
  phone: string;
  address: string;
  time: string;
  quantity: string;
  notes: string;
};

function formatAddress(a: PrintAddress | null): string {
  if (!a) return "";
  const city = [a.postalCode, a.city].filter(Boolean).join(" ");
  return `${a.street}, ${city} (${a.province})`;
}

function joinParts(parts: (string | null | false | undefined)[]): string {
  return parts.filter((p): p is string => Boolean(p && p.trim())).join(" · ");
}

function qty(value: number | null, unit: string): string | null {
  return value != null ? `${value} ${unit}` : null;
}

function pickupTime(p: NonNullable<PrintStopInput["pickup"]>): string {
  if (p.timeWindow === "SPECIFIC") {
    if (p.timeFrom && p.timeTo) return `${p.timeFrom}–${p.timeTo}`;
    if (p.timeFrom) return `dalle ${p.timeFrom}`;
    if (p.timeTo) return `entro le ${p.timeTo}`;
  }
  return timeWindowLabels[p.timeWindow];
}

/** Righe del foglio di viaggio, nell'ordine delle fermate (numerate da 1). */
export function buildPrintStops(
  stops: PrintStopInput[],
  opts: { includeInternalNotes?: boolean } = {},
): PrintStopRow[] {
  const rows: PrintStopRow[] = [];
  for (const s of stops) {
    if (s.pickup) {
      const p = s.pickup;
      rows.push({
        n: rows.length + 1,
        kind: "Ritiro",
        number: p.pickupNumber ?? "",
        customer: p.customer.name,
        phone: p.customer.phone ?? "",
        address: formatAddress(p.address),
        time: pickupTime(p),
        quantity: joinParts([qty(p.pallets, "pallet"), qty(p.colli, "colli")]),
        notes: joinParts([
          p.requiresTailLift && "Sponda idraulica",
          ...pickupDriverNotes(p, Boolean(opts.includeInternalNotes)),
          p.address.notes,
        ]),
      });
    } else if (s.reso) {
      const r = s.reso;
      rows.push({
        n: rows.length + 1,
        kind: "Reso",
        number: r.distintaNumber ?? "",
        customer: r.customer.name,
        phone: r.customer.phone ?? "",
        address: formatAddress(r.address),
        time: "",
        quantity: joinParts([qty(r.resiCount, "resi"), qty(r.pallets, "pallet"), qty(r.colli, "colli")]),
        notes: joinParts([r.notes, r.address?.notes]),
      });
    }
  }
  return rows;
}

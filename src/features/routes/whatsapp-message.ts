// Costruzione del messaggio WhatsApp del giro (testo precompilato).
// Modulo puro (nessuna dipendenza server): usabile sia lato server sia client.

import type { TimeWindow, RouteShift } from "@prisma/client";
import { timeWindowLabels, routeLabel } from "@/lib/labels";
import { formatDateIt } from "@/lib/dates";
import { pickupDriverNotes } from "@/lib/branch-settings";

type StopLite = {
  pickup: {
    pickupNumber: string | null;
    pallets: number | null;
    timeWindow: TimeWindow;
    rawNotes: string | null;
    internalNotes?: string | null;
    customer: { name: string };
    address: { street: string; city: string; province: string };
  } | null;
  reso: {
    distintaNumber: string | null;
    resiCount: number | null;
    pallets: number | null;
    notes: string | null;
    customer: { name: string };
    address: { street: string; city: string; province: string } | null;
  } | null;
};

export type WhatsappRoute = {
  routeDate: Date;
  shift: RouteShift;
  km: number | null;
  departureTime: string | null;
  notes: string | null;
  trailerPlate: string | null;
  driver: { name: string } | null;
  vehicle: { name: string } | null;
  stops: StopLite[];
};

/** Numero solo cifre per wa.me (rimuove +, spazi, ecc.). */
export function whatsappDigits(phone: string | null | undefined): string {
  return (phone ?? "").replace(/[^0-9]/g, "");
}

/** True se il numero è plausibile per WhatsApp (almeno 8 cifre). */
export function isValidWhatsappNumber(phone: string | null | undefined): boolean {
  return whatsappDigits(phone).length >= 8;
}

/** Testo del messaggio da inviare all'autista (solo testo, niente emoji). */
export function buildWhatsappMessage(
  route: WhatsappRoute,
  warehouseAddress: string,
  opts: { includeInternalNotes?: boolean } = {},
): string {
  const lines: string[] = [];
  lines.push(`*${routeLabel(route)}*`);
  lines.push(`Data: ${formatDateIt(route.routeDate)}`);
  if (route.vehicle) lines.push(`Mezzo: ${route.vehicle.name}`);
  if (route.trailerPlate) lines.push(`Semirimorchio: ${route.trailerPlate}`);
  if (route.km != null) lines.push(`Km totali: ${route.km} km`);
  lines.push(`Partenza: ${warehouseAddress}${route.departureTime ? ` - ore ${route.departureTime}` : ""}`);
  if (route.notes?.trim()) lines.push(`Note giro: ${route.notes.trim()}`);
  lines.push("");
  lines.push(`FERMATE (${route.stops.length}):`);

  route.stops.forEach((s, i) => {
    if (s.pickup) {
      const p = s.pickup;
      const num = p.pickupNumber ? `[${p.pickupNumber}] ` : "";
      lines.push(`${i + 1}) RITIRO ${num}${p.customer.name}`);
      lines.push(`   ${p.address.street}, ${p.address.city} (${p.address.province})`);
      const meta = [
        timeWindowLabels[p.timeWindow],
        p.pallets != null ? `${p.pallets} pallet` : null,
      ]
        .filter(Boolean)
        .join(" - ");
      if (meta) lines.push(`   ${meta}`);
      const notes = pickupDriverNotes(p, Boolean(opts.includeInternalNotes));
      if (notes.length > 0) lines.push(`   Note: ${notes.join(" - ")}`);
    } else if (s.reso) {
      const r = s.reso;
      const num = r.distintaNumber ? `[${r.distintaNumber}] ` : "";
      lines.push(`${i + 1}) RESO ${num}${r.customer.name}`);
      if (r.address) lines.push(`   ${r.address.street}, ${r.address.city} (${r.address.province})`);
      const meta = [
        r.resiCount != null ? `${r.resiCount} resi` : null,
        r.pallets != null ? `${r.pallets} pallet` : null,
      ]
        .filter(Boolean)
        .join(" - ");
      if (meta) lines.push(`   ${meta}`);
      if (r.notes) lines.push(`   Note: ${r.notes}`);
    }
  });

  lines.push("");
  lines.push(`Rientro: ${warehouseAddress}`);
  return lines.join("\n");
}

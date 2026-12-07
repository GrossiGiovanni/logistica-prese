// Giri automatici: per gli autisti con "Giri automatici" attivo, ogni giorno
// feriale nascono da soli un giro di MATTINA e uno di POMERIGGIO, vuoti (in
// bozza, col mezzo predefinito dell'autista), pronti per assegnare le prese.
// Qui solo la logica pura (testata); la scrittura su database è in
// auto-routes-db.ts.
import { addDaysInput, isValidDateInput, parseDateOnly } from "@/lib/dates";

export const AUTO_ROUTE_SHIFTS = ["MORNING", "AFTERNOON"] as const;
export type AutoRouteShift = (typeof AUTO_ROUTE_SHIFTS)[number];

/** Fino a quanti giorni avanti si creano i giri (pianificazione anticipata). */
export const AUTO_ROUTE_DAYS_AHEAD = 14;

/** Giorni della settimana con giri automatici (0 = domenica): lunedì–venerdì. */
export const AUTO_ROUTE_WEEKDAYS = [1, 2, 3, 4, 5];

/** La data riceve i giri automatici? Solo da oggi in avanti, feriali, entro la finestra. */
export function isAutoRouteDay(dateStr: string, today: string): boolean {
  if (!isValidDateInput(dateStr)) return false;
  if (dateStr < today || dateStr > addDaysInput(today, AUTO_ROUTE_DAYS_AHEAD)) return false;
  return AUTO_ROUTE_WEEKDAYS.includes(parseDateOnly(dateStr).getUTCDay());
}

export type AutoRouteDriver = { id: string; defaultVehicleId: string | null };
export type ExistingRoute = { driverId: string | null; shift: "MORNING" | "AFTERNOON" | "FULL_DAY" };
export type PlannedAutoRoute = { driverId: string; vehicleId: string | null; shift: AutoRouteShift };

/**
 * Giri da creare: mattina e pomeriggio per ogni autista, saltando le fasce che
 * ha già (un giro di giornata intera le copre entrambe).
 */
export function planAutoRoutes(drivers: AutoRouteDriver[], existing: ExistingRoute[]): PlannedAutoRoute[] {
  const covered = new Set<string>();
  for (const r of existing) {
    if (!r.driverId) continue;
    const shifts = r.shift === "FULL_DAY" ? AUTO_ROUTE_SHIFTS : [r.shift];
    for (const s of shifts) covered.add(`${r.driverId}:${s}`);
  }
  const planned: PlannedAutoRoute[] = [];
  for (const d of drivers) {
    for (const shift of AUTO_ROUTE_SHIFTS) {
      if (!covered.has(`${d.id}:${shift}`)) planned.push({ driverId: d.id, vehicleId: d.defaultVehicleId, shift });
    }
  }
  return planned;
}

// Logica pura della generazione delle prese fisse (testata).
import { addDaysInput, isValidDateInput } from "@/lib/dates";

/** Fino a quanti giorni avanti si generano le prese fisse (come i giri automatici). */
export const RECURRING_DAYS_AHEAD = 14;

/** La data riceve le prese fisse? Da oggi a +14 giorni, mai nel passato. */
export function isRecurringWindowDay(dateStr: string, today: string): boolean {
  if (!isValidDateInput(dateStr)) return false;
  return dateStr >= today && dateStr <= addDaysInput(today, RECURRING_DAYS_AHEAD);
}

type Recurring = { id: string; customerId: string; addressId: string };
type ExistingPickup = { recurringPickupId: string | null; customerId: string; addressId: string };

/**
 * Prese fisse da creare nella giornata: una sola per ricorrenza e nessuna se
 * il cliente ha già una presa quel giorno allo stesso indirizzo (anche inserita
 * a mano o annullata), così non nascono doppioni.
 */
export function recurringToCreate<R extends Recurring>(recurrings: R[], existing: ExistingPickup[]): R[] {
  const done = new Set(existing.map((e) => e.recurringPickupId).filter(Boolean));
  const sameStop = new Set(existing.map((e) => `${e.customerId}:${e.addressId}`));
  return recurrings.filter((r) => !done.has(r.id) && !sameStop.has(`${r.customerId}:${r.addressId}`));
}

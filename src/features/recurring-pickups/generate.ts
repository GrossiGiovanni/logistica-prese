// Modulo server-only: usa prisma, va importato solo lato server.
import { prisma } from "@/lib/db";
import { parseDateOnly, weekdayKey, todayInputValue } from "@/lib/dates";
import { settingsForBranch } from "@/lib/branch-settings-db";
import { isRecurringWindowDay, recurringToCreate } from "./select";

export type GenerateResult = { created: number; skipped: number };

/**
 * Genera le prese fisse della filiale per la data (da oggi a +14 giorni, mai lo
 * storico). Idempotente: chiamata all'apertura di Pianificazione e
 * Pianificazione Plus, così le prese fisse compaiono senza un click.
 *
 * Attiva SOLO per le filiali con "recurringPickups" (src/lib/branch-settings.ts,
 * oggi Torino): Milano riceve tutte le prese dall'import AS400 e le sue
 * vecchie ricorrenze non devono generare nulla.
 */
export async function ensureRecurringForDate(branchId: string, dateStr: string): Promise<void> {
  if (!isRecurringWindowDay(dateStr, todayInputValue())) return;
  try {
    if (!(await settingsForBranch(branchId)).recurringPickups) return;
    await generateRecurringPickups(branchId, dateStr);
  } catch (err) {
    console.warn("[ensureRecurringForDate] errore:", err);
  }
}

/**
 * Genera le prese del giorno della filiale a partire dalle sue prese fisse attive.
 *
 * - prende le RecurringPickup attive della filiale valide per quel giorno della settimana;
 * - per ognuna crea una Pickup con sourceType RECURRING copiando i default;
 * - evita duplicati (vedi recurringToCreate): una sola per ricorrenza e nessuna
 *   se il cliente ha già una presa quel giorno allo stesso indirizzo; il vincolo
 *   unico (data + ricorrenza) protegge anche da due aperture contemporanee.
 */
export async function generateRecurringPickups(branchId: string, dateStr: string): Promise<GenerateResult> {
  const date = parseDateOnly(dateStr);
  const dayKey = weekdayKey(date); // es. "monday"

  const recurrings = await prisma.recurringPickup.findMany({
    where: { branchId, active: true, [dayKey]: true },
  });
  if (recurrings.length === 0) return { created: 0, skipped: 0 };

  // Prese della giornata già presenti per questi clienti (fisse o inserite a mano).
  const existing = await prisma.pickup.findMany({
    where: { branchId, pickupDate: date, customerId: { in: recurrings.map((r) => r.customerId) } },
    select: { recurringPickupId: true, customerId: true, addressId: true },
  });

  const toCreate = recurringToCreate(recurrings, existing);
  if (toCreate.length === 0) return { created: 0, skipped: recurrings.length };

  // Creazione in blocco: una sola round-trip al database.
  await prisma.pickup.createMany({
    data: toCreate.map((r) => ({
      pickupDate: date,
      branchId: r.branchId, // la presa eredita la filiale della ricorrenza
      customerId: r.customerId,
      addressId: r.addressId,
      sourceType: "RECURRING" as const,
      // Nessuno stato: è calcolato (giro / dati di carico / annullata).
      timeWindow: r.defaultTimeWindow,
      timeFrom: r.defaultTimeFrom,
      timeTo: r.defaultTimeTo,
      pallets: r.defaultPallets,
      colli: r.defaultColli,
      weightKg: r.defaultWeightKg,
      volumeM3: r.defaultVolumeM3,
      requiresTailLift: r.defaultRequiresTailLift,
      requiresMotrice: r.defaultRequiresMotrice,
      priority: r.defaultPriority,
      rawNotes: r.defaultNotes,
      recurringPickupId: r.id,
    })),
    skipDuplicates: true,
  });

  return { created: toCreate.length, skipped: recurrings.length - toCreate.length };
}

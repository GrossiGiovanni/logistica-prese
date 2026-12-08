// Schemi Zod per la validazione di form e server action.
// I form HTML inviano stringhe: usiamo preprocessori per normalizzare
// campi vuoti -> undefined e stringhe numeriche -> number.

import { z } from "zod";

// ---------------------------------------------------------------------------
// Helper di preprocessing
// ---------------------------------------------------------------------------

/** "" / null -> undefined, altrimenti stringa trimmata. */
const optionalString = z.preprocess((v) => {
  if (v == null) return undefined;
  const s = String(v).trim();
  return s.length === 0 ? undefined : s;
}, z.string().optional());

/** Stringa obbligatoria non vuota. */
const requiredString = z.preprocess(
  (v) => (typeof v === "string" ? v.trim() : v),
  z.string().min(1, "Campo obbligatorio"),
);

/** "" -> undefined, altrimenti intero >= 0. */
const optionalInt = z.preprocess((v) => {
  if (v == null || v === "") return undefined;
  const n = Number(v);
  return Number.isNaN(n) ? v : n;
}, z.number().int().nonnegative().optional());

/** "" -> undefined, altrimenti float >= 0. */
const optionalFloat = z.preprocess((v) => {
  if (v == null || v === "") return undefined;
  const n = Number(v);
  return Number.isNaN(n) ? v : n;
}, z.number().nonnegative().optional());

/** "" -> undefined, altrimenti numero (anche negativo, virgola ammessa) — per coordinate. */
const optionalCoord = z.preprocess((v) => {
  if (v == null || v === "") return undefined;
  const n = Number(String(v).replace(",", "."));
  return Number.isNaN(n) ? v : n;
}, z.number().optional());

/** Checkbox HTML: "on" / "true" / true -> true, resto -> false. */
const checkbox = z.preprocess(
  (v) => v === "on" || v === "true" || v === true,
  z.boolean(),
);

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data non valida (formato YYYY-MM-DD)");

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

const vehicleType = z.enum(["VAN", "TRUCK", "BILICO", "MOTRICE"]);
const costLevel = z.enum(["LOW", "MEDIUM", "HIGH"]);
const pickupSourceType = z.enum(["SPOT", "RECURRING"]);
const timeWindow = z.enum(["MORNING", "AFTERNOON", "ANYTIME", "SPECIFIC"]);
const priority = z.enum(["NORMAL", "HIGH", "MANDATORY"]);
const routeShift = z.enum(["MORNING", "AFTERNOON", "FULL_DAY"]);
const routeStatus = z.enum(["DRAFT", "CONFIRMED"]);
const driverCompany = z.enum(["EUROSARDA", "RAMA", "OMAR", "ALTRO"]);

// ---------------------------------------------------------------------------
// Customer
// ---------------------------------------------------------------------------

export const customerSchema = z.object({
  name: requiredString,
  vatNumber: optionalString,
  phone: optionalString,
  email: optionalString.pipe(z.string().email("Email non valida").optional()),
  notes: optionalString,
});
export type CustomerInput = z.infer<typeof customerSchema>;

// ---------------------------------------------------------------------------
// Address
// ---------------------------------------------------------------------------

export const addressSchema = z.object({
  customerId: requiredString,
  label: optionalString,
  street: requiredString,
  city: requiredString,
  province: requiredString,
  postalCode: optionalString,
  country: z.preprocess(
    (v) => (typeof v === "string" && v.trim() ? v.trim() : "IT"),
    z.string(),
  ),
  lat: optionalCoord,
  lng: optionalCoord,
  notes: optionalString,
});
export type AddressInput = z.infer<typeof addressSchema>;

// ---------------------------------------------------------------------------
// Driver
// ---------------------------------------------------------------------------

export const driverSchema = z.object({
  name: requiredString,
  code: optionalString,
  phone: optionalString,
  whatsappEnabled: checkbox,
  company: driverCompany,
  defaultVehicleId: optionalString,
  active: checkbox,
  autoRoutes: checkbox,
  notes: optionalString,
});
export type DriverInput = z.infer<typeof driverSchema>;

// ---------------------------------------------------------------------------
// Vehicle
// ---------------------------------------------------------------------------

export const vehicleSchema = z.object({
  name: requiredString,
  plate: optionalString,
  owner: optionalString,
  vehicleType,
  capacityPallets: optionalInt,
  capacityVolumeM3: optionalFloat,
  capacityWeightKg: optionalFloat,
  availability: routeShift,
  dailyCost: optionalFloat,
  costPerKm: optionalFloat,
  hasTailLift: checkbox,
  costLevel,
  active: checkbox,
  notes: optionalString,
});
export type VehicleInput = z.infer<typeof vehicleSchema>;

// ---------------------------------------------------------------------------
// Pickup
// ---------------------------------------------------------------------------

export const pickupSchema = z.object({
  pickupNumber: optionalString,
  pickupDate: dateOnly,
  customerId: requiredString,
  addressId: requiredString,
  // Stato e origine NON si scelgono a mano: lo stato è calcolato (giro / dati di
  // carico; l'annullamento ha la sua azione) e l'origine la decide il sistema
  // (presa inserita a mano = SPOT, generata da ricorrenza = RECURRING).
  timeWindow,
  timeFrom: optionalString,
  timeTo: optionalString,
  pallets: optionalInt,
  colli: optionalInt,
  loadingMeters: optionalFloat,
  weightKg: optionalFloat,
  volumeM3: optionalFloat,
  destination: optionalString,
  requiresTailLift: checkbox,
  requiresMotrice: checkbox,
  priority,
  rawNotes: optionalString,
  internalNotes: optionalString,
});
export type PickupInput = z.infer<typeof pickupSchema>;

// ---------------------------------------------------------------------------
// Reso (consegna resi al cliente, senza ritiro)
// ---------------------------------------------------------------------------

export const resoSchema = z.object({
  distintaNumber: optionalString,
  resoDate: dateOnly,
  customerId: requiredString,
  addressId: optionalString,
  resiCount: optionalInt,
  pallets: optionalInt,
  colli: optionalInt,
  notes: optionalString,
});
export type ResoInput = z.infer<typeof resoSchema>;

// ---------------------------------------------------------------------------
// RecurringPickup
// ---------------------------------------------------------------------------

export const recurringPickupSchema = z.object({
  customerId: requiredString,
  addressId: requiredString,
  active: checkbox,
  monday: checkbox,
  tuesday: checkbox,
  wednesday: checkbox,
  thursday: checkbox,
  friday: checkbox,
  saturday: checkbox,
  sunday: checkbox,
  defaultTimeWindow: timeWindow,
  defaultTimeFrom: optionalString,
  defaultTimeTo: optionalString,
  defaultPallets: optionalInt,
  defaultColli: optionalInt,
  defaultWeightKg: optionalFloat,
  defaultVolumeM3: optionalFloat,
  defaultRequiresTailLift: checkbox,
  defaultRequiresMotrice: checkbox,
  defaultPriority: priority,
  defaultNotes: optionalString,
});
export type RecurringPickupInput = z.infer<typeof recurringPickupSchema>;

// ---------------------------------------------------------------------------
// Route
// ---------------------------------------------------------------------------

// Lo stato del giro NON fa parte del form: si conferma solo col pulsante
// dedicato (setRouteStatus). Un campo "status" eventualmente inviato viene scartato.
/** Targa: maiuscolo, spazi multipli ridotti a uno; vuota = nessuna targa. */
const optionalPlate = z.preprocess((v) => {
  if (v == null) return undefined;
  const s = String(v).trim().replace(/\s+/g, " ").toUpperCase();
  return s.length === 0 ? undefined : s;
}, z.string().max(20).optional());

export const routeSchema = z.object({
  routeDate: dateOnly,
  driverId: optionalString,
  vehicleId: optionalString,
  shift: routeShift,
  departureTime: optionalString,
  returnTime: optionalString,
  trailerPlate: optionalPlate,
  km: optionalFloat,
  notes: optionalString,
});
export type RouteInput = z.infer<typeof routeSchema>;

// ---------------------------------------------------------------------------
// Helper: estrae i dati da FormData e li valida.
// ---------------------------------------------------------------------------

export type ActionResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string[]> };

export function parseForm<T extends z.ZodTypeAny>(
  schema: T,
  formData: FormData,
): { success: true; data: z.infer<T> } | { success: false; result: ActionResult } {
  const raw = Object.fromEntries(formData.entries());
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const flat = parsed.error.flatten();
    return {
      success: false,
      result: {
        ok: false,
        error: "Dati non validi. Controlla i campi evidenziati.",
        fieldErrors: flat.fieldErrors as Record<string, string[]>,
      },
    };
  }
  return { success: true, data: parsed.data };
}

// Comportamenti specifici per filiale (per codice: MI, TO, ...).
// Le filiali non elencate (e Milano) mantengono il comportamento standard.

export type BranchSettings = {
  /** Le "Note interne" delle prese vanno anche all'autista (WhatsApp e stampa). */
  driverSeesInternalNotes: boolean;
  /** Prese fisse (ricorrenti) generate in automatico all'apertura della pianificazione. */
  recurringPickups: boolean;
  /** Costi visibili (Rama, Omar, Industriale, noli, costo giri) in schermate ed export. */
  showCosts: boolean;
};

const DEFAULTS: BranchSettings = { driverSeesInternalNotes: false, recurringPickups: false, showCosts: true };

// Torino scrive le indicazioni operative per l'autista nelle note interne
// (a Milano contengono solo il riferimento all'import AS400) e ha prese fisse
// giornaliere (es. Monge), mentre Milano riceve tutte le prese dall'AS400.
// A Torino i costi (Rama/Omar/Industriale) per ora non servono: nascosti.
const BY_CODE: Record<string, Partial<BranchSettings>> = {
  TO: { driverSeesInternalNotes: true, recurringPickups: true, showCosts: false },
};

export function branchSettings(code: string | null | undefined): BranchSettings {
  return { ...DEFAULTS, ...(code ? BY_CODE[code.toUpperCase()] : undefined) };
}

/** Note tecniche scritte dall'import AS400: non servono all'autista. */
const IMPORT_NOTE = /^\s*Import AS400:/i;

/** Note di una presa da comunicare all'autista, nell'ordine: operative, poi interne. */
export function pickupDriverNotes(
  p: { rawNotes: string | null; internalNotes?: string | null },
  includeInternal: boolean,
): string[] {
  const notes = [p.rawNotes, includeInternal ? p.internalNotes : null];
  return notes
    .map((n) => (n ?? "").trim())
    .filter((n) => n.length > 0 && !IMPORT_NOTE.test(n));
}

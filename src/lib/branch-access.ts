// Accesso degli utenti alle filiali (logica pura, testata).
//
// Regola: un utente SENZA righe in UserBranchAccess vede tutte le filiali;
// con delle righe vede solo quelle. Se l'autenticazione è attiva ma l'utente
// non è riconosciuto, nessuna filiale (meglio chiuso che aperto per errore).

export type BranchLite = { id: string; name: string; code: string };

export type AccessSubject =
  | { kind: "user"; grants: { branchId: string }[] }
  | { kind: "anonymous" } // autenticazione attiva, utente non riconosciuto
  | { kind: "no-auth" }; // sviluppo locale senza Supabase configurato

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Filiali attive che il soggetto può usare, nell'ordine dato. */
export function allowedBranches<B extends BranchLite>(active: B[], subject: AccessSubject): B[] {
  if (subject.kind === "no-auth") return active;
  if (subject.kind === "anonymous") return [];
  if (subject.grants.length === 0) return active;
  const ids = new Set(subject.grants.map((g) => g.branchId));
  return active.filter((b) => ids.has(b.id));
}

/**
 * Filiale corrente: quella del cookie se consentita; altrimenti, se l'utente
 * ne ha una sola, quella (niente schermata di scelta); altrimenti va scelta.
 */
export function resolveCurrentBranch<B extends BranchLite>(cookieId: string | undefined, allowed: B[]): B | null {
  const fromCookie = cookieId ? allowed.find((b) => b.id === cookieId) : undefined;
  if (fromCookie) return fromCookie;
  return allowed.length === 1 ? allowed[0] : null;
}

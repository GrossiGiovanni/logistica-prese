// Contesto filiale (multi-filiale Milano / Torino / ...).
// La filiale corrente è memorizzata in un cookie e verificata su DB e sui
// permessi dell'utente (UserBranchAccess). Ogni query operativa deve filtrare
// per branchId per non mischiare i dati.

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCurrentUserEmail, isAuthConfigured } from "@/lib/supabase/server";
import {
  allowedBranches,
  normalizeEmail,
  resolveCurrentBranch,
  type AccessSubject,
  type BranchLite,
} from "@/lib/branch-access";

export const BRANCH_COOKIE = "branch";

export type BranchInfo = BranchLite;

/** Id filiale dal cookie (NON verificato: usare getCurrentBranch). */
async function getCurrentBranchCookie(): Promise<string | undefined> {
  return (await cookies()).get(BRANCH_COOKIE)?.value || undefined;
}

/** Chi sta usando l'app e a quali filiali è stato limitato. */
const getAccessSubject = cache(async (): Promise<AccessSubject> => {
  if (!isAuthConfigured()) return { kind: "no-auth" };
  const email = await getCurrentUserEmail();
  if (!email) return { kind: "anonymous" };
  const grants = await prisma.userBranchAccess.findMany({
    where: { email: normalizeEmail(email) },
    select: { branchId: true },
  });
  return { kind: "user", grants };
});

/** Filiali attive CONSENTITE all'utente (schermata di scelta e selettore). */
export const listBranches = cache(async (): Promise<BranchInfo[]> => {
  const active = await prisma.branch.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, code: true },
  });
  return allowedBranches(active, await getAccessSubject());
});

/**
 * Filiale corrente verificata (deduplicata per richiesta): quella del cookie se
 * attiva e consentita all'utente; se l'utente ne ha una sola, quella.
 * Ritorna null se va scelta (o se l'utente non ha filiali).
 */
export const getCurrentBranch = cache(async (): Promise<BranchInfo | null> => {
  return resolveCurrentBranch(await getCurrentBranchCookie(), await listBranches());
});

/** Filiale corrente o redirect alla schermata di scelta. */
export async function requireBranch(): Promise<BranchInfo> {
  const b = await getCurrentBranch();
  if (!b) redirect("/scegli-filiale");
  return b;
}

/** Solo l'id filiale corrente (per i filtri delle query). Redirect se manca. */
export async function requireBranchId(): Promise<string> {
  return (await requireBranch()).id;
}

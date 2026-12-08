"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { BRANCH_COOKIE, listBranches } from "@/lib/branch";

const ONE_YEAR = 60 * 60 * 24 * 365;

/** Seleziona la filiale operativa (solo tra quelle consentite all'utente). */
export async function selectBranch(formData: FormData): Promise<void> {
  const id = String(formData.get("branchId") ?? "").trim();
  const branch = id ? (await listBranches()).find((b) => b.id === id) : undefined;
  if (!branch) redirect("/scegli-filiale");

  (await cookies()).set(BRANCH_COOKIE, branch.id, {
    path: "/",
    maxAge: ONE_YEAR,
    sameSite: "lax",
  });
  // Nessuna pagina in cache della filiale precedente: tutto si ricarica.
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

/** Torna alla schermata di scelta filiale (cambio filiale). */
export async function switchBranch(): Promise<void> {
  (await cookies()).delete(BRANCH_COOKIE);
  revalidatePath("/", "layout");
  redirect("/scegli-filiale");
}

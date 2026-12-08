// Apre direttamente l'unica filiale consentita all'utente (niente schermata
// di scelta per chi lavora su una sola sede). Imposta il cookie e va in Home.
import { NextResponse, type NextRequest } from "next/server";
import { BRANCH_COOKIE, listBranches } from "@/lib/branch";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const branches = await listBranches();
  const target = new URL(branches.length === 1 ? "/dashboard" : "/scegli-filiale", request.url);
  const res = NextResponse.redirect(target);
  if (branches.length === 1) {
    res.cookies.set(BRANCH_COOKIE, branches[0].id, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  return res;
}

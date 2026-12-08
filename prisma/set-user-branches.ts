// Gestione degli accessi degli utenti alle filiali (tabella UserBranchAccess).
// Le email NON stanno nel codice (repository pubblico): si passano come argomenti.
//
// Regola: un utente senza righe vede TUTTE le filiali; con delle righe solo quelle.
//
// Uso:
//   npx tsx prisma/set-user-branches.ts --list
//   npx tsx prisma/set-user-branches.ts --branches TO --email a@x.com --email b@x.com          (anteprima)
//   npx tsx prisma/set-user-branches.ts --branches TO --email a@x.com --yes                    (applica)
//   npx tsx prisma/set-user-branches.ts --branches ALL --email a@x.com --yes   (tutte le filiali = nessuna restrizione)
import { PrismaClient } from "@prisma/client";
import { normalizeEmail } from "../src/lib/branch-access";

const args = process.argv.slice(2);
const has = (flag: string) => args.includes(flag);
const values = (flag: string) => args.flatMap((a, i) => (a === flag && args[i + 1] ? [args[i + 1]] : []));

const prisma = new PrismaClient();

async function list() {
  const rows = await prisma.userBranchAccess.findMany({
    orderBy: [{ email: "asc" }],
    select: { email: true, branch: { select: { code: true } } },
  });
  const byEmail = new Map<string, string[]>();
  for (const r of rows) byEmail.set(r.email, [...(byEmail.get(r.email) ?? []), r.branch.code]);
  if (byEmail.size === 0) console.log("Nessuna restrizione: tutti gli utenti vedono tutte le filiali.");
  for (const [email, codes] of byEmail) console.log(`${email}: ${codes.sort().join(", ")}`);
  console.log("(gli utenti non elencati vedono tutte le filiali)");
}

async function main() {
  if (has("--list")) return list();

  const emails = values("--email").map(normalizeEmail);
  const branchArg = values("--branches")[0];
  if (emails.length === 0 || !branchArg) {
    throw new Error("Servono --email <email> (anche ripetuto) e --branches <MI,TO|ALL>. Vedi l'intestazione del file.");
  }
  if (emails.some((e) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))) throw new Error("Email non valida.");

  const all = await prisma.branch.findMany({ select: { id: true, code: true } });
  const codes = branchArg.toUpperCase() === "ALL" ? [] : branchArg.toUpperCase().split(",").map((c) => c.trim());
  const unknown = codes.filter((c) => !all.some((b) => b.code === c));
  if (unknown.length) throw new Error(`Filiali sconosciute: ${unknown.join(", ")}`);
  const branchIds = all.filter((b) => codes.includes(b.code)).map((b) => b.id);

  for (const e of emails) console.log(`${e} → ${codes.length ? codes.join(", ") : "TUTTE le filiali (nessuna restrizione)"}`);
  if (!has("--yes")) {
    console.log("\nANTEPRIMA: nulla è stato scritto. Aggiungi --yes per applicare.");
    return;
  }
  await prisma.$transaction(async (tx) => {
    await tx.userBranchAccess.deleteMany({ where: { email: { in: emails } } });
    if (branchIds.length) {
      await tx.userBranchAccess.createMany({
        data: emails.flatMap((email) => branchIds.map((branchId) => ({ email, branchId }))),
      });
    }
  });
  console.log("\nApplicato.");
  await list();
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

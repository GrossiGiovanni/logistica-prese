// Lato server: crea i giri automatici (mattina/pomeriggio) di una giornata.
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { parseDateOnly, todayInputValue } from "@/lib/dates";
import { isAutoRouteDay, planAutoRoutes } from "./auto-routes";

/**
 * Garantisce che nella giornata ci siano i giri vuoti di mattina e pomeriggio
 * per gli autisti attivi della filiale con "Giri automatici". Chiamata
 * all'apertura di pianificazione e giri: per qualunque giorno feriale (da oggi
 * a +14) i giri sono già pronti, senza crearli a mano.
 *
 * Idempotente e sicura con più utenti insieme: ogni giro passa dal registro
 * AutoRouteSeed (unico per autista+giorno+fascia), quindi nasce una volta sola
 * e, se eliminato a mano, non ricompare. Best-effort: un errore non blocca la
 * pagina. Restituisce quanti giri ha creato.
 */
export async function ensureAutoRoutesForDate(branchId: string, dateStr: string): Promise<number> {
  if (!isAutoRouteDay(dateStr, todayInputValue())) return 0;
  try {
    const drivers = await prisma.driver.findMany({
      where: { branchId, active: true, autoRoutes: true },
      orderBy: { name: "asc" },
      select: { id: true, defaultVehicleId: true },
    });
    if (drivers.length === 0) return 0;
    const routeDate = parseDateOnly(dateStr);

    return await prisma.$transaction(async (tx) => {
      const existing = await tx.route.findMany({
        where: { branchId, routeDate, driverId: { in: drivers.map((d) => d.id) } },
        select: { driverId: true, shift: true },
      });
      const planned = planAutoRoutes(drivers, existing);
      if (planned.length === 0) return 0;

      // Prenota nel registro: passano solo le fasce mai create prima.
      const reserved = await tx.$queryRaw<{ driverId: string; shift: string }[]>`
        INSERT INTO "AutoRouteSeed" ("id", "driverId", "routeDate", "shift")
        VALUES ${Prisma.join(
          planned.map((p) => Prisma.sql`(${randomUUID()}, ${p.driverId}, ${dateStr}::date, ${p.shift}::"RouteShift")`),
        )}
        ON CONFLICT ("driverId", "routeDate", "shift") DO NOTHING
        RETURNING "driverId", "shift"`;
      const ok = new Set(reserved.map((r) => `${r.driverId}:${r.shift}`));
      const toCreate = planned.filter((p) => ok.has(`${p.driverId}:${p.shift}`));
      if (toCreate.length === 0) return 0;

      // Giri in bozza (default), vuoti, col mezzo predefinito dell'autista.
      await tx.route.createMany({
        data: toCreate.map((p) => ({ branchId, routeDate, driverId: p.driverId, vehicleId: p.vehicleId, shift: p.shift })),
      });
      return toCreate.length;
    });
  } catch (err) {
    console.warn("[ensureAutoRoutesForDate] errore:", err);
    return 0;
  }
}

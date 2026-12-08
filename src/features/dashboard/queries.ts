import { prisma } from "@/lib/db";
import { parseDateOnly } from "@/lib/dates";
import { hasMissingData } from "@/lib/warnings";
import { pickupInclude } from "@/features/pickups/queries";
import { routeInclude } from "@/features/routes/queries";
import { unassignedPickupsWhere } from "@/lib/pickup-where";
import { dailyRouteKpis } from "./daily-kpi";

/**
 * Statistiche operative del giorno, riutilizzate da /dashboard e /pianificazione.
 * Le prese annullate sono escluse dai conteggi.
 */
export async function getDailyStats(branchId: string, dateStr: string) {
  const date = parseDateOnly(dateStr);

  const [pickups, routes, availableVehicles, unassigned] = await Promise.all([
    prisma.pickup.findMany({
      where: { branchId, pickupDate: date, cancelledAt: null },
      include: pickupInclude,
      orderBy: [{ priority: "desc" }, { timeWindow: "asc" }],
    }),
    prisma.route.findMany({
      where: { branchId, routeDate: date },
      include: routeInclude,
      orderBy: [{ shift: "asc" }, { createdAt: "asc" }],
    }),
    prisma.vehicle.count({ where: { branchId, active: true } }),
    // KPI "Non assegnate": STESSA regola della lista (recuperi dei giorni prima
    // inclusi), così il numero coincide sempre con le prese elencate.
    prisma.pickup.count({ where: unassignedPickupsWhere(branchId, dateStr) }),
  ]);

  const total = pickups.length;
  const recurring = pickups.filter((p) => p.sourceType === "RECURRING").length;
  const spot = pickups.filter((p) => p.sourceType === "SPOT").length;
  const missingData = pickups.filter((p) => hasMissingData(p)).length;

  // Giri/mezzi effettivi: solo giri con fermate (i giri automatici vuoti no).
  const routeKpi = dailyRouteKpis(routes);

  return {
    pickups,
    routes,
    kpi: {
      total,
      recurring,
      spot,
      unassigned,
      missingData,
      routesCount: routeKpi.routesCount,
      vehiclesUsed: routeKpi.vehiclesUsed,
      availableVehicles,
      motriciUsed: routeKpi.motriciUsed,
    },
  };
}

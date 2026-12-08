// KPI dei giri della giornata. Contano solo i giri con almeno una fermata:
// i giri automatici rimasti vuoti non sono giri effettivi né mezzi usati.

type KpiRoute = {
  vehicleId: string | null;
  vehicle: { vehicleType: string } | null;
  stops: unknown[];
};

export function dailyRouteKpis(routes: KpiRoute[]) {
  const active = routes.filter((r) => r.stops.length > 0);
  const vehicles = new Set(active.map((r) => r.vehicleId).filter((v): v is string => Boolean(v)));
  // Mezzi motrice distinti (una motrice su più giri conta una volta).
  const motrici = new Set(
    active
      .filter((r) => r.vehicle?.vehicleType === "MOTRICE")
      .map((r) => r.vehicleId)
      .filter((v): v is string => Boolean(v)),
  );
  return { routesCount: active.length, vehiclesUsed: vehicles.size, motriciUsed: motrici.size };
}

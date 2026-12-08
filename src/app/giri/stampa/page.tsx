import Link from "next/link";
import { RoutePrintSheet } from "@/features/routes/RoutePrintSheet";
import { PrintButton } from "@/features/routes/PrintButton";
import { listRoutesForPrint } from "@/features/routes/queries";
import { warehouseForBranch } from "@/lib/warehouse-db";
import { requireBranch } from "@/lib/branch";
import { branchSettings } from "@/lib/branch-settings";
import { formatDateIt, parseDateOnly, safeDateInput, tomorrowInputValue } from "@/lib/dates";

// Tutti i fogli di viaggio della giornata (un giro per pagina): solo i giri
// con almeno una fermata, così i giri automatici rimasti vuoti non si stampano.
export default async function StampaGiriGiornoPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date } = await searchParams;
  const selectedDate = safeDateInput([date], tomorrowInputValue());
  const branch = await requireBranch();
  const [routes, warehouse] = await Promise.all([
    listRoutesForPrint(branch.id, selectedDate),
    warehouseForBranch(branch.id),
  ]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        {routes.length > 0 ? <PrintButton label={`Stampa ${routes.length} giri / Salva PDF`} /> : null}
        <Link href={`/giri?date=${selectedDate}`} className="btn-secondary">Torna ai giri</Link>
        <span className="text-xs text-slate-500">
          Giri del {formatDateIt(parseDateOnly(selectedDate))} con almeno una fermata, uno per pagina.
        </span>
      </div>
      {routes.length === 0 ? (
        <div className="card px-4 py-8 text-center text-sm text-slate-500">
          Nessun giro con fermate in questa giornata.
        </div>
      ) : (
        routes.map((r, i) => (
          <RoutePrintSheet
            key={r.id}
            route={r}
            warehouseAddress={warehouse.address}
            branchName={branch.name}
            includeInternalNotes={branchSettings(branch.code).driverSeesInternalNotes}
            pageBreak={i < routes.length - 1}
          />
        ))
      )}
    </div>
  );
}

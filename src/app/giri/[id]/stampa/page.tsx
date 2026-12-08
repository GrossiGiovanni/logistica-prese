import Link from "next/link";
import { notFound } from "next/navigation";
import { RoutePrintSheet } from "@/features/routes/RoutePrintSheet";
import { PrintButton } from "@/features/routes/PrintButton";
import { getRouteForPrint } from "@/features/routes/queries";
import { warehouseForBranch } from "@/lib/warehouse-db";
import { requireBranch } from "@/lib/branch";
import { branchSettings } from "@/lib/branch-settings";

export default async function StampaGiroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const branch = await requireBranch();
  const [route, warehouse] = await Promise.all([getRouteForPrint(branch.id, id), warehouseForBranch(branch.id)]);
  if (!route) notFound();

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <PrintButton label="Stampa / Salva PDF" />
        <Link href={`/giri/${route.id}`} className="btn-secondary">Torna al giro</Link>
        <span className="text-xs text-slate-500">
          Per un PDF scegli «Salva come PDF» come stampante.
        </span>
      </div>
      <RoutePrintSheet route={route} warehouseAddress={warehouse.address} branchName={branch.name}
            includeInternalNotes={branchSettings(branch.code).driverSeesInternalNotes} />
    </div>
  );
}

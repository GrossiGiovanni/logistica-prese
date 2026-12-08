import Link from "next/link";
import { PageHeader } from "@/components/ui/PageHeader";
import { DateSelector } from "@/components/ui/DateSelector";
import { PlusBoard, type PlusPickup, type PlusRoute } from "@/features/plus/PlusBoard";
import { listUnassignedPickups } from "@/features/pickups/queries";
import { listRoutes } from "@/features/routes/queries";
import { ensureRecurringForDate } from "@/features/recurring-pickups/generate";
import { ensureAutoRoutesForDate } from "@/features/routes/auto-routes-db";
import { getOpDate } from "@/lib/persisted-filters";
import { requireBranchId } from "@/lib/branch";
import {
  getRouteWarnings,
  routeTotalPallets,
  routeOccupiedMeters,
  pickupPalletEquivalent,
  pickupMetersEquivalent,
  pickupFitsShift,
  hasLoadData,
  routeWarningLabels,
} from "@/lib/warnings";
import { fetchRoutePolyline } from "@/lib/distance";
import { warehouseForBranch } from "@/lib/warehouse-db";
import { timeWindowLabels, priorityLabels, routeShiftLabels, routeLabel } from "@/lib/labels";
import { pickupOperationalStatus, pickupOperationalStatusLabels } from "@/lib/pickup-status";
import { formatDateIt, tomorrowInputValue, parseDateOnly, toDateInputValue, safeDateInput } from "@/lib/dates";

// Palette colori dei giri (ciclica)
const COLORS = [
  "#2563eb", "#16a34a", "#ea580c", "#9333ea", "#dc2626",
  "#0891b2", "#ca8a04", "#db2777", "#4f46e5", "#059669",
];

type PickupSource = {
  id: string;
  pickupNumber: string | null;
  pickupDate: Date;
  pallets: number | null;
  loadingMeters: number | null;
  volumeM3: number | null;
  timeWindow: keyof typeof timeWindowLabels;
  priority: keyof typeof priorityLabels;
  requiresMotrice: boolean;
  cancelledAt: Date | null;
  rawNotes: string | null;
  customer: { name: string };
  address: { street: string; city: string; province: string; lat: number | null; lng: number | null };
};

function toPlusPickup(p: PickupSource, selectedDate: string, inRoute: boolean): PlusPickup {
  return {
    id: p.id,
    numero: p.pickupNumber,
    customer: p.customer.name,
    address: `${p.address.street}, ${p.address.city} (${p.address.province})`,
    lat: p.address.lat,
    lng: p.address.lng,
    palletEq: Math.round(pickupPalletEquivalent(p)),
    metersEq: Math.round(pickupMetersEquivalent(p) * 10) / 10,
    timeWindow: p.timeWindow,
    timeLabel: timeWindowLabels[p.timeWindow],
    priority: p.priority,
    priorityLabel: priorityLabels[p.priority],
    requiresMotrice: p.requiresMotrice,
    statusLabel: pickupOperationalStatusLabels[pickupOperationalStatus({ ...p, routeStopsCount: inRoute ? 1 : 0 })],
    notes: p.rawNotes,
    isBacklog: toDateInputValue(p.pickupDate) !== selectedDate,
    dateLabel: formatDateIt(p.pickupDate),
  };
}

export default async function PianificazionePlusPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date } = await searchParams;
  const branchId = await requireBranchId();
  const selectedDate = safeDateInput([date, await getOpDate()], tomorrowInputValue());

  await ensureRecurringForDate(branchId, selectedDate);
  // Giri vuoti di mattina/pomeriggio per gli autisti con "Giri automatici".
  await ensureAutoRoutesForDate(branchId, selectedDate);

  const [unassignedRaw, routesRaw, warehouse] = await Promise.all([
    listUnassignedPickups(branchId, selectedDate),
    listRoutes(branchId, selectedDate),
    warehouseForBranch(branchId),
  ]);

  // Percorsi (polyline) dei giri con fermate, in parallelo.
  const polylines = await Promise.all(
    routesRaw.map((r) => {
      const addresses = r.stops
        .map((s) => s.pickup?.address ?? s.reso?.address)
        .filter((a): a is NonNullable<typeof a> => a != null);
      return addresses.length > 0 ? fetchRoutePolyline(addresses, warehouse) : Promise.resolve(null);
    }),
  );

  const routes: PlusRoute[] = routesRaw.map((r, i) => {
    const warnings = getRouteWarnings(r, routesRaw).map((w) => routeWarningLabels[w]);
    return {
      id: r.id,
      label: routeLabel(r),
      shiftLabel: routeShiftLabels[r.shift],
      km: r.km,
      palletTot: routeTotalPallets(r),
      metersTot: routeOccupiedMeters(r),
      capacity: r.vehicle?.capacityPallets ?? null,
      warnings,
      color: COLORS[i % COLORS.length],
      polyline: polylines[i],
      // Solo le fermate-presa vanno sulla lavagna (i resi non hanno marker qui).
      stops: r.stops
        .filter((s) => s.pickup != null)
        .map((s) => ({
          seq: s.sequence,
          warnings: [
            !pickupFitsShift(s.pickup!.timeWindow, r.shift) ? "Fascia diversa dal giro" : null,
            !hasLoadData(s.pickup!) ? "Carico mancante" : null,
          ].filter((w): w is string => w != null),
          pickup: toPlusPickup(s.pickup!, selectedDate, true),
        })),
    };
  });

  const unassigned: PlusPickup[] = unassignedRaw.map((p) => toPlusPickup(p, selectedDate, false));

  return (
    <div>
      <PageHeader
        title="Pianificazione Plus"
        description={`Lavagna operativa del ${formatDateIt(parseDateOnly(selectedDate))} — prese e giri su mappa`}
      >
        <DateSelector value={selectedDate} label="Giorno" />
        <Link href={`/pianificazione?date=${selectedDate}`} className="btn-secondary">
          Pianificazione classica
        </Link>
      </PageHeader>

      <PlusBoard
        warehouse={warehouse.coords}
        unassigned={unassigned}
        routes={routes}
        date={selectedDate}
        apiKey={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? ""}
      />
    </div>
  );
}

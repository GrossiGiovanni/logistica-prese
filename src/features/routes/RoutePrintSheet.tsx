// Foglio di viaggio del giro, pensato per la stampa A4 (o "Salva come PDF").
// Contiene quello che l'autista riceverebbe su WhatsApp, più lo spazio per
// ora di arrivo e firma a ogni fermata.
import { buildPrintStops } from "./print-sheet";
import type { PrintRoute } from "./queries";
import { routeShiftLabels, routeLabel } from "@/lib/labels";
import { formatDateIt } from "@/lib/dates";

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="font-semibold text-slate-900">{value}</div>
    </div>
  );
}

export function RoutePrintSheet({
  route,
  warehouseAddress,
  branchName,
  includeInternalNotes = false,
  pageBreak = false,
}: {
  route: PrintRoute;
  warehouseAddress: string;
  branchName?: string;
  /** Note interne delle prese anche sul foglio (impostazione di filiale). */
  includeInternalNotes?: boolean;
  /** Salto pagina dopo il foglio (stampa di più giri). */
  pageBreak?: boolean;
}) {
  const rows = buildPrintStops(route.stops, { includeInternalNotes });
  const totalPallets = route.stops.reduce((sum, s) => sum + (s.pickup?.pallets ?? s.reso?.pallets ?? 0), 0);
  const vehicle = route.vehicle
    ? `${route.vehicle.name}${route.vehicle.plate && !route.vehicle.name.includes(route.vehicle.plate) ? ` (${route.vehicle.plate})` : ""}`
    : "Da assegnare";

  return (
    <article
      className={`print-sheet mx-auto mb-8 max-w-5xl bg-white p-6 text-[12px] text-slate-900 shadow print:mb-0 print:max-w-none print:p-0 print:shadow-none ${
        pageBreak ? "break-after-page" : ""
      }`}
    >
      <header className="mb-3 flex items-start justify-between border-b-2 border-slate-900 pb-2">
        <div>
          <div className="text-[10px] uppercase tracking-wide text-slate-500">
            Eurosarda S.p.A.{branchName ? ` · Filiale di ${branchName}` : ""}
          </div>
          <h1 className="text-lg font-bold">Foglio di viaggio — {routeLabel(route)}</h1>
        </div>
        <div className="text-right">
          <div className="text-base font-bold">{formatDateIt(route.routeDate)}</div>
          <div>{routeShiftLabels[route.shift]}</div>
        </div>
      </header>

      <section className="mb-3 grid grid-cols-4 gap-x-4 gap-y-2">
        <Info label="Autista" value={route.driver?.name ?? "Da assegnare"} />
        <Info label="Mezzo" value={vehicle} />
        <Info label="Semirimorchio" value={route.trailerPlate ?? "____________"} />
        <Info
          label="Fermate · pallet"
          value={`${rows.length} · ${totalPallets}${route.vehicle?.capacityPallets != null ? ` / ${route.vehicle.capacityPallets}` : ""} plt`}
        />
        <Info label="Partenza da" value={warehouseAddress} />
        <Info label="Ora partenza" value={route.departureTime ?? "____:____"} />
        <Info label="Ora rientro" value={route.returnTime ?? "____:____"} />
        <Info label="Km previsti" value={route.km != null ? `${route.km} km` : "—"} />
      </section>

      {route.notes?.trim() ? (
        <section className="mb-3 rounded border-2 border-slate-900 px-2 py-1.5">
          <span className="font-bold">Note giro: </span>
          <span className="whitespace-pre-line">{route.notes.trim()}</span>
        </section>
      ) : null}

      {rows.length === 0 ? (
        <p className="rounded border border-slate-300 p-4 text-center text-slate-500">
          Nessuna fermata nel giro.
        </p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-slate-100 text-left text-[10px] uppercase tracking-wide">
              <th className="border border-slate-400 px-1.5 py-1">#</th>
              <th className="border border-slate-400 px-1.5 py-1">Tipo / N.</th>
              <th className="border border-slate-400 px-1.5 py-1">Cliente</th>
              <th className="border border-slate-400 px-1.5 py-1">Indirizzo</th>
              <th className="border border-slate-400 px-1.5 py-1">Orario</th>
              <th className="border border-slate-400 px-1.5 py-1">Quantità</th>
              <th className="border border-slate-400 px-1.5 py-1">Note</th>
              <th className="w-24 border border-slate-400 px-1.5 py-1">Ora arrivo / firma</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.n} className="break-inside-avoid align-top">
                <td className="border border-slate-400 px-1.5 py-1.5 text-center font-bold">{r.n}</td>
                <td className="border border-slate-400 px-1.5 py-1.5">
                  <div className="font-semibold">{r.kind.toUpperCase()}</div>
                  {r.number ? <div className="text-[11px] text-slate-600">{r.number}</div> : null}
                </td>
                <td className="border border-slate-400 px-1.5 py-1.5">
                  <div className="font-semibold">{r.customer}</div>
                  {r.phone ? <div className="text-[11px] text-slate-600">Tel. {r.phone}</div> : null}
                </td>
                <td className="border border-slate-400 px-1.5 py-1.5">{r.address || "—"}</td>
                <td className="border border-slate-400 px-1.5 py-1.5">{r.time}</td>
                <td className="border border-slate-400 px-1.5 py-1.5">{r.quantity}</td>
                <td className="border border-slate-400 px-1.5 py-1.5">{r.notes}</td>
                <td className="border border-slate-400 px-1.5 py-1.5" />
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <footer className="mt-3 grid grid-cols-2 gap-6">
        <div>
          <div>
            <span className="text-slate-500">Rientro a: </span>
            <span className="font-semibold">{warehouseAddress}</span>
          </div>
          <div className="mt-3 text-slate-500">Note autista:</div>
          <div className="mt-5 border-b border-slate-400" />
          <div className="mt-5 border-b border-slate-400" />
        </div>
        <div className="flex flex-col justify-end">
          <div className="text-slate-500">Firma autista</div>
          <div className="mt-8 border-b border-slate-400" />
        </div>
      </footer>
    </article>
  );
}

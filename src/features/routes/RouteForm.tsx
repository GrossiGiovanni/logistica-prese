"use client";

import { useActionState, useState, useRef, useEffect, useCallback, startTransition } from "react";
import { useRouter } from "next/navigation";
import type { Route, Driver, Vehicle } from "@prisma/client";
import { createRoute, updateRoute, autosaveRouteDraft, confirmRoute } from "./actions";
import { FormSection, Field } from "@/components/forms/FormSection";
import { routeShiftLabels, vehicleTypeLabels, toOptions } from "@/lib/labels";
import { toDateInputValue } from "@/lib/dates";
import type { ActionResult } from "@/lib/validations";

export function RouteForm({
  route,
  drivers,
  vehicles,
  defaultDate,
}: {
  route?: Route;
  drivers: Pick<Driver, "id" | "name" | "defaultVehicleId">[];
  vehicles: Pick<Vehicle, "id" | "name" | "vehicleType">[];
  defaultDate: string;
}) {
  // L'id vive in un ref perché serve dentro callback stabili (autosave e submit).
  const draftIdRef = useRef(route?.id ?? "");
  const router = useRouter();
  const isNew = !route;

  // Salvataggio automatico in corso: il submit lo aspetta, così non nascono
  // due giri (uno dall'autosave e uno da "Crea giro").
  const inflightRef = useRef<Promise<void> | null>(null);
  const submittingRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Se l'autosave ha già creato la bozza, il submit deve AGGIORNARE quel giro,
  // altrimenti si creerebbe un doppione.
  const submitAction = useCallback(
    async (prev: ActionResult | null, fd: FormData): Promise<ActionResult> => {
      if (timer.current) clearTimeout(timer.current);
      submittingRef.current = true;
      try {
        if (inflightRef.current) await inflightRef.current;
      } catch {
        // l'esito dell'autosave non blocca il salvataggio esplicito
      }
      const id = draftIdRef.current;
      try {
        if (id) {
          fd.set("id", id);
          const res = await updateRoute(prev, fd);
          // "Salva e conferma": prima i dati, poi lo stato (azione dedicata).
          if (res.ok && fd.get("intent") === "confirm") {
            await confirmRoute(id);
            router.refresh();
          }
          // "Crea giro" su una bozza già salvata in automatico: apri il giro.
          if (res.ok && isNew) router.push(`/giri/${id}`);
          return res;
        }
        return await createRoute(prev, fd);
      } finally {
        submittingRef.current = false;
      }
    },
    [isNew, router],
  );
  const [state, formAction, isPending] = useActionState<ActionResult | null, FormData>(submitAction, null);

  // Submit gestito a mano (non con <form action>): React 19 dopo un'azione di
  // form AZZERA i campi, ma le tendine controllate (autista/mezzo) restavano a
  // video su "Nessuno" e il salvataggio automatico successivo cancellava
  // autista e mezzo dal giro. Così il form resta com'è dopo il salvataggio.
  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.value === "confirm") fd.set("intent", "confirm");
    startTransition(() => formAction(fd));
  }
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  // Abbinamento fisso autista <-> mezzo: scelto l'uno, propone l'altro.
  const driverToVehicle = new Map(drivers.map((d) => [d.id, d.defaultVehicleId ?? ""]));
  const vehicleToDriver = new Map<string, string>();
  for (const d of drivers) {
    if (d.defaultVehicleId && !vehicleToDriver.has(d.defaultVehicleId)) {
      vehicleToDriver.set(d.defaultVehicleId, d.id);
    }
  }

  const [driverId, setDriverId] = useState(route?.driverId ?? "");
  const [vehicleId, setVehicleId] = useState(route?.vehicleId ?? "");

  // --- Salvataggio automatico in BOZZA ---------------------------------
  // Se l'operatore cambia pagina mentre compila, il giro non va perso: viene
  // salvato come bozza e ritrovato esattamente com'era.
  const formRef = useRef<HTMLFormElement>(null);
  const [draftId, setDraftId] = useState(route?.id ?? "");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const saveDraft = useCallback(async () => {
    const form = formRef.current;
    if (!form || submittingRef.current) return;
    // Un autosave alla volta, in ordine: il successivo parte dopo il precedente.
    const previous = inflightRef.current;
    const run = (async () => {
      if (previous) await previous.catch(() => undefined);
      if (submittingRef.current) return;
      const fd = new FormData(form);
      if (draftIdRef.current) fd.set("id", draftIdRef.current);
      setSaving(true);
      try {
        const res = await autosaveRouteDraft(fd);
        if (res.ok) {
          if (res.id && !draftIdRef.current) {
            draftIdRef.current = res.id;
            setDraftId(res.id);
          }
          setSavedAt(new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }));
        }
      } finally {
        setSaving(false);
      }
    })();
    inflightRef.current = run;
    await run;
    if (inflightRef.current === run) inflightRef.current = null;
  }, []);

  /** Programma un salvataggio dopo una breve pausa dalla digitazione. */
  const scheduleSave = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void saveDraft(), 800);
  }, [saveDraft]);

  // Salva anche se la pagina viene chiusa/abbandonata di colpo.
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function onDriverChange(next: string) {
    setDriverId(next);
    const v = driverToVehicle.get(next);
    if (v) setVehicleId(v); // propone il mezzo predefinito dell'autista
    scheduleSave();
  }
  function onVehicleChange(next: string) {
    setVehicleId(next);
    const d = vehicleToDriver.get(next);
    if (d) setDriverId(d); // propone l'autista associato al mezzo
    scheduleSave();
  }

  // Nome giro generato automaticamente: "Autista / Mezzo".
  const driverName = drivers.find((d) => d.id === driverId)?.name ?? "Autista da assegnare";
  const vehicleName = vehicles.find((v) => v.id === vehicleId)?.name ?? "Mezzo da assegnare";

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      onChange={scheduleSave}
      onBlur={scheduleSave}
      className="space-y-4"
    >
      {draftId ? <input type="hidden" name="id" value={draftId} /> : null}

      <div className="rounded-lg border border-brand-200 bg-brand-50 px-4 py-2 text-sm">
        <span className="text-slate-500">Nome giro: </span>
        <span className="font-semibold text-slate-900">{driverName} / {vehicleName}</span>
      </div>

      <FormSection title="Dati giro">
        <Field label="Data *" htmlFor="routeDate" error={errors?.routeDate}>
          <input
            id="routeDate"
            name="routeDate"
            type="date"
            defaultValue={route ? toDateInputValue(route.routeDate) : defaultDate}
            required
            className="field-input"
          />
        </Field>
        <Field label="Fascia *" htmlFor="shift" error={errors?.shift}>
          <select id="shift" name="shift" defaultValue={route?.shift ?? "FULL_DAY"} className="field-input">
            {toOptions(routeShiftLabels).map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </Field>
        <Field label="Autista" htmlFor="driverId" error={errors?.driverId} hint="Scelto l'autista, il mezzo predefinito viene proposto in automatico.">
          <select id="driverId" name="driverId" value={driverId} onChange={(e) => onDriverChange(e.target.value)} className="field-input">
            <option value="">Nessuno</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Mezzo" htmlFor="vehicleId" error={errors?.vehicleId} hint="Scelto il mezzo, viene proposto l'autista associato.">
          <select id="vehicleId" name="vehicleId" value={vehicleId} onChange={(e) => onVehicleChange(e.target.value)} className="field-input">
            <option value="">Nessuno</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
                {v.vehicleType === "MOTRICE" ? ` (${vehicleTypeLabels.MOTRICE})` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="Targa semirimorchio"
          htmlFor="trailerPlate"
          error={errors?.trailerPlate}
          hint="Comunicata all'autista su WhatsApp e sul foglio di viaggio."
        >
          <input
            id="trailerPlate"
            name="trailerPlate"
            defaultValue={route?.trailerPlate ?? ""}
            maxLength={20}
            placeholder="es. XA123BC"
            className="field-input uppercase"
          />
        </Field>
        {/* Nessun campo "Stato": il giro si conferma solo col pulsante dedicato,
            così il salvataggio (anche automatico) non può mai cambiarlo. */}
        <Field label="Ora partenza" htmlFor="departureTime" error={errors?.departureTime}>
          <input id="departureTime" name="departureTime" type="time" defaultValue={route?.departureTime ?? ""} className="field-input" />
        </Field>
        <Field label="Ora rientro" htmlFor="returnTime" error={errors?.returnTime}>
          <input id="returnTime" name="returnTime" type="time" defaultValue={route?.returnTime ?? ""} className="field-input" />
        </Field>
        <Field label="Km percorsi" hint="Calcolati automaticamente dalle fermate (magazzino → prese → magazzino)">
          <input
            value={route?.km != null ? `${route.km} km` : "— (in attesa di fermate / API)"}
            disabled
            className="field-input bg-slate-50 text-slate-500"
          />
        </Field>
        <Field label="Note" htmlFor="notes" error={errors?.notes} full>
          <textarea id="notes" name="notes" defaultValue={route?.notes ?? ""} rows={2} className="field-input" />
        </Field>
      </FormSection>

      {state && !state.ok ? <p className="text-sm text-red-600">{state.error}</p> : null}
      {state && state.ok ? <p className="text-sm text-emerald-600">Modifiche salvate.</p> : null}

      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-primary" disabled={isPending}>
          {isPending ? "Attendere..." : draftId ? "Salva modifiche" : "Crea giro"}
        </button>
        {route && route.status === "DRAFT" ? (
          <button
            type="submit"
            value="confirm"
            className="btn-secondary border-emerald-300 text-emerald-700"
            disabled={isPending}
            title="Salva i dati e conferma il giro"
          >
            Salva e conferma
          </button>
        ) : null}
        {draftId && !route ? (
          <a href={`/giri/${draftId}`} className="btn-secondary">
            Apri giro (assegna prese)
          </a>
        ) : null}
        <a href="/giri" className="btn-secondary">Indietro</a>

        {/* Stato del salvataggio automatico. Il salvataggio automatico NON cambia
            lo stato del giro: un giro confermato resta confermato. */}
        <span className="ml-auto text-xs text-slate-400">
          {saving
            ? "Salvataggio…"
            : savedAt
              ? `Salvato alle ${savedAt}`
              : route?.status === "CONFIRMED"
                ? "Le modifiche vengono salvate automaticamente (il giro resta confermato)"
                : "Le modifiche vengono salvate automaticamente"}
        </span>
      </div>
    </form>
  );
}

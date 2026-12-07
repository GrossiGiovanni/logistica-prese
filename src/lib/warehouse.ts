// Magazzino di partenza/rientro dei giri, PER FILIALE.
// Ogni giro parte e torna al magazzino della propria filiale: km, percorso su
// mappa e messaggio WhatsApp usano tutti questo punto. Modificabile qui.
// Le coordinate sono geocodificate una tantum dall'indirizzo (stesso servizio
// dell'app), così i km partono dallo stesso punto mostrato in mappa.

export type Warehouse = {
  address: string;
  coords: { lat: number; lng: number };
};

export const WAREHOUSES: Record<string, Warehouse> = {
  MI: {
    address: "Via Ticino 33, 20098 San Giuliano Milanese MI, Italia",
    coords: { lat: 45.3839047, lng: 9.2535401 },
  },
  TO: {
    address: "Strada della Merla 43, 10036 Cebrosa (Settimo Torinese) TO, Italia",
    coords: { lat: 45.141524, lng: 7.7381386 },
  },
};

/** Magazzino usato se la filiale non ne ha uno configurato. */
export const DEFAULT_WAREHOUSE = WAREHOUSES.MI;

/** Magazzino della filiale indicata dal codice (MI, TO, ...). */
export function warehouseForBranchCode(code: string | null | undefined): Warehouse {
  return (code && WAREHOUSES[code.toUpperCase()]) || DEFAULT_WAREHOUSE;
}

/** Origine/destinazione per le API Google: coordinate precise del magazzino. */
export function warehouseParam(w: Warehouse): string {
  return `${w.coords.lat},${w.coords.lng}`;
}

// Import CONTROLLATO delle anagrafiche di una filiale da Excel:
//   - clienti (codice AS400, ragione sociale AS/400, indirizzo di ritiro, località, provincia)
//   - autisti con il loro mezzo (autista, targa, tipologia)
//
// Pensato per essere sicuro:
//  - di default è una SIMULAZIONE: mostra cosa farebbe e non scrive nulla;
//  - con --yes scrive tutto in UN'UNICA TRANSAZIONE (o tutto o niente);
//  - solo aggiunte: clienti già presenti (stesso nome), mezzi già presenti (stessa
//    targa) e autisti già presenti (stesso nome) vengono lasciati invariati;
//  - i file Excel NON vanno nel repository (contengono dati di clienti).
//
// Uso:
//   npx tsx prisma/import-anagrafiche-filiale.ts --branch TO --clienti <file.xlsx> --autisti <file.xlsx>
//   ... --yes   (applica)

import "dotenv/config";
import ExcelJS from "exceljs";
import { PrismaClient, type VehicleType } from "@prisma/client";
import { geocodeAddress } from "../src/lib/geocode";

const args = process.argv.slice(2);
const opt = (n: string) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const APPLY = args.includes("--yes");
const BRANCH = opt("--branch");
const CLIENTI = opt("--clienti");
const AUTISTI = opt("--autisti");
if (!BRANCH || (!CLIENTI && !AUTISTI)) {
  console.error("Uso: --branch <codice> [--clienti <file.xlsx>] [--autisti <file.xlsx>] [--yes]");
  process.exit(1);
}

// AS400 tronca la località a 15 caratteri: completamento dei nomi noti
// (servono per la geocodifica e per riconoscere gli stessi indirizzi negli import).
const LOCALITA_TRONCATE: Record<string, string> = {
  "SETTIMO TORINES": "SETTIMO TORINESE",
  "MONTALDO SCARAM": "MONTALDO SCARAMPI",
  "MONASTEROLO DI": "MONASTEROLO DI SAVIGLIANO",
  "SAN GIUSTO CANA": "SAN GIUSTO CANAVESE",
  "VILLANOVA D'AST": "VILLANOVA D'ASTI",
  "CASCINE VICA RI": "CASCINE VICA",
  "SAN MAURO TORIN": "SAN MAURO TORINESE",
  "RIVALTA DI TORI": "RIVALTA DI TORINO",
  "MADONNA DELL'OL": "MADONNA DELL'OLMO",
  "CASELLE TORINES": "CASELLE TORINESE",
};

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();
/** Stessa normalizzazione dell'import AS400: i nomi devono combaciare. */
const key = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

function cellText(v: ExcelJS.CellValue): string {
  if (v == null) return "";
  if (typeof v === "object") {
    if ("richText" in v) return clean(v.richText.map((r) => r.text).join(""));
    if ("text" in v) return clean(v.text);
    if ("result" in v) return clean(v.result);
    return "";
  }
  return clean(v);
}

/** Righe del primo foglio a partire dalla riga di intestazione che contiene `marker`. */
async function readRows(file: string, marker: RegExp): Promise<{ n: number; cells: string[] }[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const ws = wb.worksheets[0];
  const rows: { n: number; cells: string[] }[] = [];
  let header = -1;
  ws.eachRow({ includeEmpty: false }, (row, n) => {
    const cells = (row.values as ExcelJS.CellValue[]).slice(1).map(cellText);
    if (header < 0) {
      if (cells.some((c) => marker.test(c))) header = n;
      return;
    }
    if (cells.some((c) => c)) rows.push({ n, cells });
  });
  if (header < 0) throw new Error(`${file}: intestazione non trovata`);
  return rows;
}

const prisma = new PrismaClient();

async function main() {
  const branch = await prisma.branch.findUnique({ where: { code: BRANCH } });
  if (!branch) throw new Error(`Filiale ${BRANCH} non trovata`);
  console.log(`Filiale: ${branch.name} (${branch.code}) — ${APPLY ? "APPLICAZIONE" : "SIMULAZIONE (nessuna scrittura)"}\n`);

  const avvisi: string[] = [];

  // ---------------------------------------------------------------- clienti
  type NuovoCliente = {
    name: string;
    code: string;
    address: { street: string; city: string; province: string; coords: { lat: number; lng: number } | null } | null;
  };
  const nuoviClienti: NuovoCliente[] = [];
  let clientiEsistenti = 0;
  if (CLIENTI) {
    const existing = await prisma.customer.findMany({ where: { branchId: branch.id }, select: { name: true } });
    const seen = new Set(existing.map((c) => key(c.name)));
    for (const { n, cells } of await readRows(CLIENTI, /ragione sociale/i)) {
      const [code = "", name = "", street = "", cityRaw = "", prov = ""] = cells;
      if (!name) {
        avvisi.push(`Riga ${n}: indirizzo senza cliente (${[street, cityRaw, prov].filter(Boolean).join(", ")}) — ignorata`);
        continue;
      }
      if (seen.has(key(name))) {
        clientiEsistenti++;
        continue;
      }
      seen.add(key(name));
      let address: NuovoCliente["address"] = null;
      const city = LOCALITA_TRONCATE[cityRaw.toUpperCase()] ?? cityRaw;
      if (street && /[A-Z0-9]/i.test(street) && city) {
        address = { street, city, province: prov, coords: null };
      } else if (street || cityRaw) {
        avvisi.push(`Riga ${n} ${name}: indirizzo incompleto ("${street}", "${cityRaw}") — cliente creato senza indirizzo`);
      }
      nuoviClienti.push({ name, code, address });
    }
  }

  // --------------------------------------------------------- autisti / mezzi
  type NuovoAutista = { name: string; plate: string; type: VehicleType; vehicleExists: boolean };
  const nuoviAutisti: NuovoAutista[] = [];
  let autistiEsistenti = 0;
  if (AUTISTI) {
    const drivers = await prisma.driver.findMany({ where: { branchId: branch.id }, select: { name: true } });
    const dSeen = new Set(drivers.map((d) => key(d.name)));
    const vehicles = await prisma.vehicle.findMany({ where: { branchId: branch.id }, select: { plate: true } });
    const vSeen = new Set(vehicles.map((v) => key(v.plate ?? "")));
    for (const { n, cells } of await readRows(AUTISTI, /^autista$/i)) {
      const [name = "", plateRaw = "", tipo = ""] = cells;
      const plate = plateRaw.toUpperCase().replace(/\s+/g, "");
      if (!name || !plate) {
        avvisi.push(`Riga ${n} autisti: dati mancanti (autista "${name}", targa "${plate}") — ignorata`);
        continue;
      }
      if (dSeen.has(key(name))) {
        autistiEsistenti++;
        continue;
      }
      const type: VehicleType = /motrice/i.test(tipo) ? "MOTRICE" : /bilico/i.test(tipo) ? "BILICO" : "TRUCK";
      nuoviAutisti.push({ name, plate, type, vehicleExists: vSeen.has(key(plate)) });
    }
  }

  // Geocodifica PRIMA della transazione (chiamate di rete).
  if (APPLY) {
    for (const c of nuoviClienti) {
      if (c.address) c.address.coords = await geocodeAddress(c.address);
    }
  }

  console.log(`Clienti nuovi: ${nuoviClienti.length} (già presenti: ${clientiEsistenti})`);
  console.log(`  di cui con indirizzo di ritiro: ${nuoviClienti.filter((c) => c.address).length}`);
  console.log(`Autisti nuovi: ${nuoviAutisti.length} (già presenti: ${autistiEsistenti})`);
  for (const a of nuoviAutisti) {
    console.log(`  + ${a.name} → ${a.type} ${a.plate}${a.vehicleExists ? " (mezzo già presente)" : " (nuovo mezzo)"}`);
  }
  for (const c of nuoviClienti.filter((x) => x.address)) {
    console.log(`  + ${c.name}: ${c.address!.street}, ${c.address!.city} (${c.address!.province})`);
  }
  if (avvisi.length) console.log("\nAvvisi:\n  - " + avvisi.join("\n  - "));

  if (!APPLY) {
    console.log("\nSimulazione: nessuna modifica. Per applicare: --yes");
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      for (const c of nuoviClienti) {
        await tx.customer.create({
          data: {
            branchId: branch.id,
            name: c.name,
            notes: c.code ? `Codice AS400: ${c.code}` : null,
            ...(c.address
              ? {
                  addresses: {
                    create: {
                      street: c.address.street,
                      city: c.address.city,
                      province: c.address.province,
                      ...(c.address.coords ? { lat: c.address.coords.lat, lng: c.address.coords.lng } : {}),
                    },
                  },
                }
              : {}),
          },
        });
      }
      for (const a of nuoviAutisti) {
        const vehicle =
          (await tx.vehicle.findFirst({ where: { branchId: branch.id, plate: a.plate } })) ??
          (await tx.vehicle.create({
            data: {
              branchId: branch.id,
              name: `${a.type} ${a.plate}`,
              plate: a.plate,
              vehicleType: a.type,
              // Capienze standard come per gli altri mezzi; costi da completare in anagrafica.
              capacityPallets: a.type === "BILICO" ? 33 : a.type === "MOTRICE" ? 18 : null,
              costLevel: a.type === "MOTRICE" ? "HIGH" : "MEDIUM",
            },
          }));
        await tx.driver.create({
          data: { branchId: branch.id, name: a.name, defaultVehicleId: vehicle.id },
        });
      }
    },
    { timeout: 120_000, maxWait: 15_000 },
  );

  const geo = nuoviClienti.filter((c) => c.address?.coords).length;
  console.log(`\nApplicato. Indirizzi geocodificati: ${geo}/${nuoviClienti.filter((c) => c.address).length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

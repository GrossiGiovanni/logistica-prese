import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { parseDateOnly } from "@/lib/dates";

export const routeInclude = {
  driver: true,
  vehicle: true,
  stops: {
    orderBy: { sequence: "asc" },
    include: {
      pickup: {
        include: {
          customer: { select: { id: true, name: true } },
          address: {
            select: { id: true, label: true, street: true, city: true, province: true, lat: true, lng: true },
          },
        },
      },
      reso: {
        include: {
          customer: { select: { id: true, name: true } },
          address: {
            select: { id: true, label: true, street: true, city: true, province: true, lat: true, lng: true },
          },
        },
      },
    },
  },
} satisfies Prisma.RouteInclude;

export type RouteWithRelations = Prisma.RouteGetPayload<{ include: typeof routeInclude }>;

export function listRoutes(branchId: string, date?: string) {
  return prisma.route.findMany({
    where: { branchId, ...(date ? { routeDate: parseDateOnly(date) } : {}) },
    include: routeInclude,
    // A parità di creazione (giri automatici nati insieme) ordine per autista.
    orderBy: [{ routeDate: "asc" }, { shift: "asc" }, { createdAt: "asc" }, { driver: { name: "asc" } }],
  });
}

/**
 * Tutti i giri di una giornata, nella forma minima che serve ai warning
 * "autista/mezzo già impegnato" (getRouteWarnings(route, dayRoutes)).
 */
export function listDayRoutesForWarnings(branchId: string, date: Date) {
  return prisma.route.findMany({
    where: { branchId, routeDate: date },
    select: { id: true, shift: true, driverId: true, vehicleId: true, stops: { select: { id: true } } },
  });
}

export function getRoute(branchId: string, id: string) {
  return prisma.route.findFirst({ where: { id, branchId }, include: routeInclude });
}

// --- Stampa del giro (foglio di viaggio) -------------------------------------
const printAddressSelect = {
  select: { street: true, city: true, province: true, postalCode: true, notes: true },
} as const;

export const printRouteInclude = {
  driver: { select: { name: true } },
  vehicle: { select: { name: true, plate: true, capacityPallets: true } },
  stops: {
    orderBy: { sequence: "asc" },
    include: {
      pickup: {
        include: { customer: { select: { name: true, phone: true } }, address: printAddressSelect },
      },
      reso: {
        include: { customer: { select: { name: true, phone: true } }, address: printAddressSelect },
      },
    },
  },
} satisfies Prisma.RouteInclude;

export type PrintRoute = Prisma.RouteGetPayload<{ include: typeof printRouteInclude }>;

export function getRouteForPrint(branchId: string, id: string) {
  return prisma.route.findFirst({ where: { id, branchId }, include: printRouteInclude });
}

/** Giri della giornata con almeno una fermata, per la stampa di tutti i fogli. */
export function listRoutesForPrint(branchId: string, date: string) {
  return prisma.route.findMany({
    where: { branchId, routeDate: parseDateOnly(date), stops: { some: {} } },
    include: printRouteInclude,
    orderBy: [{ shift: "asc" }, { driver: { name: "asc" } }, { createdAt: "asc" }],
  });
}

-- AlterTable
ALTER TABLE "Driver" ADD COLUMN     "autoRoutes" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "AutoRouteSeed" (
    "id" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "routeDate" DATE NOT NULL,
    "shift" "RouteShift" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AutoRouteSeed_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AutoRouteSeed_driverId_routeDate_shift_key" ON "AutoRouteSeed"("driverId", "routeDate", "shift");

-- AddForeignKey
ALTER TABLE "AutoRouteSeed" ADD CONSTRAINT "AutoRouteSeed_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Dati: giri automatici attivi per gli autisti attivi della filiale di Torino.
UPDATE "Driver" SET "autoRoutes" = true
WHERE "active" = true
  AND "branchId" IN (SELECT "id" FROM "Branch" WHERE "code" = 'TO');

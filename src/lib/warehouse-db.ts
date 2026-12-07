// Lato server: magazzino della filiale a partire dal suo id.
import { prisma } from "@/lib/db";
import { warehouseForBranchCode, type Warehouse } from "./warehouse";

export async function warehouseForBranch(branchId: string | null | undefined): Promise<Warehouse> {
  if (!branchId) return warehouseForBranchCode(null);
  const branch = await prisma.branch.findUnique({ where: { id: branchId }, select: { code: true } });
  return warehouseForBranchCode(branch?.code);
}

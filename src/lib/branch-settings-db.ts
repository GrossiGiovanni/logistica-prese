// Lato server: impostazioni della filiale a partire dal suo id.
import { prisma } from "@/lib/db";
import { branchSettings, type BranchSettings } from "./branch-settings";

export async function settingsForBranch(branchId: string | null | undefined): Promise<BranchSettings> {
  if (!branchId) return branchSettings(null);
  const branch = await prisma.branch.findUnique({ where: { id: branchId }, select: { code: true } });
  return branchSettings(branch?.code);
}

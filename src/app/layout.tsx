import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { getCurrentUserEmail } from "@/lib/supabase/server";
import { getCurrentBranch, listBranches } from "@/lib/branch";

export const metadata: Metadata = {
  title: "Logistica Prese",
  description: "MVP pianificazione prese/ritiri logistici giornalieri",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [userEmail, branch, branches] = await Promise.all([getCurrentUserEmail(), getCurrentBranch(), listBranches()]);

  return (
    <html lang="it">
      <body>
        <div className="flex min-h-screen">
          <Sidebar userEmail={userEmail} branch={branch} canSwitchBranch={branches.length > 1} />
          <main className="flex-1 overflow-x-hidden">
            <div className="mx-auto max-w-7xl p-6 print:max-w-none print:p-0">{children}</div>
          </main>
        </div>
      </body>
    </html>
  );
}

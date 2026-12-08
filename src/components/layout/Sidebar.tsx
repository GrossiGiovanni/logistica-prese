"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/features/auth/actions";
import { switchBranch } from "@/features/branch/actions";
import { Logo } from "./Logo";
import { branchSettings } from "@/lib/branch-settings";

type BranchInfo = { id: string; name: string; code: string };

type NavLink = { href: string; label: string };
type NavItem = NavLink | { label: string; children: NavLink[] };

const nav: NavItem[] = [
  { href: "/dashboard", label: "Home" },
  {
    label: "Pianificazione",
    children: [
      { href: "/pianificazione", label: "Pianificazione" },
      { href: "/pianificazione-plus", label: "Pianificazione Plus" },
    ],
  },
  {
    label: "Prese",
    children: [
      { href: "/prese", label: "Prese" },
      { href: "/importa", label: "Importa" },
      // "Prese fisse": solo per le filiali che le usano (Torino), vedi navFor().
    ],
  },
  { href: "/giri", label: "Giri" },
  { href: "/carichi", label: "Carichi" },
  {
    label: "Report",
    children: [
      { href: "/storico", label: "Storico" },
      { href: "/report-mensile", label: "Report mensile" },
      { href: "/resi", label: "Resi" },
      { href: "/autisti-eurosarda", label: "Autisti Eurosarda" },
    ],
  },
  {
    label: "Anagrafica",
    children: [
      { href: "/clienti", label: "Clienti" },
      { href: "/autisti", label: "Autisti" },
      { href: "/mezzi", label: "Mezzi" },
      { href: "/trazionisti", label: "Trazionisti" },
    ],
  },
];

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + "/");
}

const linkClass = (active: boolean, nested = false) =>
  "block rounded-md py-2 text-sm font-medium transition " +
  (nested ? "px-3 pl-6 " : "px-3 ") +
  (active ? "bg-white/15 text-white" : "text-white hover:bg-white/10");

function NavGroup({ label, links }: { label: string; links: NavLink[] }) {
  const pathname = usePathname();
  const hasActive = links.some((c) => isActive(pathname, c.href));
  const [open, setOpen] = useState(hasActive);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={
          "flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition " +
          (hasActive ? "text-white" : "text-white hover:bg-white/10")
        }
      >
        <span>{label}</span>
        <span className={"text-xs transition-transform " + (open ? "rotate-90" : "")}>▸</span>
      </button>
      {open ? (
        <div className="mt-0.5 space-y-0.5">
          {links.map((c) => (
            <Link key={c.href} href={c.href} className={linkClass(isActive(pathname, c.href), true)}>
              {c.label}
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

const PRESE_FISSE: NavLink = { href: "/prese-fisse", label: "Prese fisse" };

/** Menu della filiale: "Prese fisse" solo dove sono attive (a Milano arriva tutto dall'AS400). */
function navFor(code: string | undefined): NavItem[] {
  if (!branchSettings(code).recurringPickups) return nav;
  return nav.map((item) =>
    "children" in item && item.label === "Prese" ? { ...item, children: [...item.children, PRESE_FISSE] } : item,
  );
}

export function Sidebar({
  userEmail,
  branch,
  canSwitchBranch = true,
}: {
  userEmail?: string;
  branch?: BranchInfo | null;
  /** False per chi è abilitato a una sola filiale: niente "Cambia filiale". */
  canSwitchBranch?: boolean;
}) {
  const pathname = usePathname();

  // Niente sidebar nella pagina di login, nella scelta filiale e nel cambio password.
  if (pathname === "/login" || pathname === "/scegli-filiale" || pathname === "/cambia-password") {
    return null;
  }

  return (
    <aside className="flex w-56 shrink-0 flex-col print:hidden border-r border-brand-950 bg-brand-900 text-white">
      <div className="border-b border-white/10 px-3 pb-3 pt-3">
        <div className="rounded-md bg-white px-2 py-2">
          <Logo className="w-full" />
        </div>
        <div className="mt-2 text-center text-[11px] font-medium uppercase tracking-widest text-brand-200">
          Pianificazione ritiri
        </div>
      </div>

      {branch ? (
        <div className="border-b border-white/10 px-3 py-2">
          <div className="flex items-center justify-between rounded-md bg-white/10 px-2.5 py-1.5">
            <div className="min-w-0">
              <div className="text-[10px] font-medium uppercase tracking-wide text-brand-200">Filiale</div>
              <div className="truncate text-sm font-semibold text-white">{branch.name}</div>
            </div>
            {canSwitchBranch ? (
              <form action={switchBranch}>
                <button
                  type="submit"
                  className="rounded-md px-2 py-1 text-xs font-medium text-white transition hover:bg-white/15"
                  title="Cambia filiale"
                >
                  Cambia
                </button>
              </form>
            ) : null}
          </div>
        </div>
      ) : null}
      <nav className="flex-1 space-y-1 p-2">
        {navFor(branch?.code).map((item) =>
          "children" in item ? (
            <NavGroup key={item.label} label={item.label} links={item.children} />
          ) : (
            <Link key={item.href} href={item.href} className={linkClass(isActive(pathname, item.href))}>
              {item.label}
            </Link>
          ),
        )}
      </nav>
      <div className="border-t border-white/10 px-4 py-3">
        {userEmail ? (
          <div className="mb-2 truncate text-xs text-brand-200" title={userEmail}>
            {userEmail}
          </div>
        ) : null}
        <form action={signOut}>
          <button type="submit" className="w-full rounded-md px-3 py-2 text-left text-sm font-medium text-white transition hover:bg-white/10">
            Esci
          </button>
        </form>
      </div>
    </aside>
  );
}

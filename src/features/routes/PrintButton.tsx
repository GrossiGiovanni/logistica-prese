"use client";

/** Apre la finestra di stampa del browser (da lì anche "Salva come PDF"). */
export function PrintButton({ label = "Stampa" }: { label?: string }) {
  return (
    <button type="button" className="btn-primary" onClick={() => window.print()}>
      {label}
    </button>
  );
}

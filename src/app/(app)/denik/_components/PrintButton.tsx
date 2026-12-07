"use client";

import { Icon } from "@/components/icons";

/** Export to PDF through the browser's print dialog ("Uložit jako PDF"). */
export function PrintButton() {
  return (
    <>
      <button type="button" className="btn btn-secondary w-full text-sm text-primary-dark" onClick={() => window.print()}>
        <Icon name="download" size={18} />
        Exportovat deník do PDF
      </button>
      <p className="m-0 text-[12px] text-muted">Otevře tisk – zvolte „Uložit jako PDF“. Vytiskne se aktuálně vyfiltrovaný seznam.</p>
    </>
  );
}

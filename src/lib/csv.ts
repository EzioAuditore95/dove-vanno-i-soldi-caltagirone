// CSV per i download della pagina /dati, pensati per aprirsi bene nei fogli di
// calcolo italiani: separatore ";", decimali con la virgola, BOM UTF-8.

export type Cella = string | number | boolean | null | undefined;
export type Tabella = { colonne: string[]; righe: Cella[][] };

/** Importo in centesimi → euro con due decimali e la virgola, senza separatore delle migliaia (es. 1234,56). */
export function euroCsv(centesimi: number | null | undefined): string {
  if (centesimi === null || centesimi === undefined || !Number.isFinite(centesimi)) return "";
  const segno = centesimi < 0 ? "-" : "";
  const c = Math.abs(Math.round(centesimi));
  return `${segno}${Math.floor(c / 100)},${String(c % 100).padStart(2, "0")}`;
}

function cella(v: Cella): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? "sì" : "no";
  const s = typeof v === "number" ? String(v).replace(".", ",") : v;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Testo CSV completo, con BOM perché Excel riconosca l'UTF-8. */
export function toCsv({ colonne, righe }: Tabella): string {
  return "﻿" + [colonne, ...righe].map((r) => r.map(cella).join(";")).join("\r\n") + "\r\n";
}

"use client";
// Statistiche di visita senza cookie (Vercel Web Analytics). Dall'indirizzo si
// tolgono parametri e ancora: un link al calcolatore può contenere il reddito.
import { Analytics } from "@vercel/analytics/next";

export function Statistiche() {
  return <Analytics beforeSend={(e) => ({ ...e, url: e.url.split(/[?#]/)[0] })} />;
}

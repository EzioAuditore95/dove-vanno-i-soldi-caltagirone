// Collegamento fra progetti (PNRR, fondi europei e di coesione) e appalti, attraverso
// il CUP: ANAC pubblica le coppie CIG-CUP, i progetti hanno il loro CUP.
import { opencoesione, pnrr } from "./dati";

export type ProgettoCollegato = { cup: string; titolo: string; fonte: "PNRR" | "Fondi europei"; pagina: "/pnrr" | "/fondi-europei" };

/** Progetto PNRR o di coesione per CUP. Se un CUP sta in entrambe le fonti vale quello PNRR (OpenCoesione riporta anche progetti PNRR). */
export const progettiPerCup = (() => {
  const m = new Map<string, ProgettoCollegato>();
  const aggiungi = (p: ProgettoCollegato) => {
    if (!m.has(p.cup)) m.set(p.cup, p);
  };
  for (const p of pnrr.progetti) if (p.cup) aggiungi({ cup: p.cup, titolo: p.titolo, fonte: "PNRR", pagina: "/pnrr" });
  for (const p of opencoesione.progetti) if (p.cup) aggiungi({ cup: p.cup, titolo: p.titolo, fonte: "Fondi europei", pagina: "/fondi-europei" });
  return m;
})();

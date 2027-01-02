// Edifici delle scuole statali (edifici-scolastici.json, anagrafe del Ministero
// dell'Istruzione). Funzioni pure: i test le eseguono con Node.

export type Certificato = "si" | "no" | "in-parte" | "discorde" | "non-definito";
export type Edificio = {
  codice: string;
  indirizzo: string;
  /** primo: infanzia, primaria e media (di competenza del Comune); secondo: superiori (Provincia o Città metropolitana). */
  ciclo: "primo" | "secondo" | "misto";
  scuole: { codice: string; nome: string | null; istituto: string | null }[];
  agibilita: Certificato;
  prevenzioneIncendi: Certificato;
  costruzione: string | null;
};
export type ContoEdifici = { edifici: number; conAgibilita: number; conPrevenzioneIncendi: number };
export type EdificiScolastici = { annoScolastico: string; edifici: Edificio[]; confronto: (ContoEdifici & { nome: string; istat: string })[]; italia: ContoEdifici };

export const TESTO_CERTIFICATO: Record<Certificato, string> = { si: "Sì", no: "No", "in-parte": "In parte", discorde: "Dati discordi", "non-definito": "Non indicato" };

export const delCiclo = (e: readonly Edificio[], ciclo: "primo" | "secondo") => e.filter((x) => x.ciclo === ciclo);

export function contaEdifici(e: readonly Edificio[]): ContoEdifici {
  return { edifici: e.length, conAgibilita: e.filter((x) => x.agibilita === "si").length, conPrevenzioneIncendi: e.filter((x) => x.prevenzioneIncendi === "si").length };
}

/** Somma di più Comuni: con pochi edifici per Comune le percentuali singole dicono poco. */
export function sommaConti(c: readonly ContoEdifici[]): ContoEdifici {
  return c.reduce((s, x) => ({ edifici: s.edifici + x.edifici, conAgibilita: s.conAgibilita + x.conAgibilita, conPrevenzioneIncendi: s.conPrevenzioneIncendi + x.conPrevenzioneIncendi }), { edifici: 0, conAgibilita: 0, conPrevenzioneIncendi: 0 });
}

/** Nomi delle scuole nell'edificio, senza doppioni (infanzia e primaria hanno spesso lo stesso nome). */
export function nomiScuole(e: Edificio): string[] {
  const visti = new Map<string, string>();
  for (const s of e.scuole) {
    const nome = (s.nome ?? s.codice).replace(/["“”]/g, "").replace(/\s+/g, " ").trim();
    const chiave = nome.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!visti.has(chiave)) visti.set(chiave, nome);
  }
  return [...visti.values()];
}

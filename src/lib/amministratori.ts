// Chi governa: l'Anagrafe del Ministero dell'Interno dà nomi, cariche e liste,
// ma dopo un rimpasto resta indietro anche di anni. La giunta allora viene da
// una verifica fatta a mano sul sito del Comune (registro/amministratori-verifica.json),
// insieme ai documenti che il Comune pubblica in Amministrazione trasparente.

export type Persona = { nome: string; carica: string; organo: "giunta" | "consiglio"; liste: string[]; eletto: string | null; inCaricaDal: string | null };
export type PersonaGiunta = Persona & { deleghe: string | null };
export type DocumentiTrasparenza = { scheda: number; curriculum: boolean; dichiarazioni: string | null; attoNomina: boolean };
export type Verifica = {
  verificatoIl: string;
  fonti: Record<"giunta" | "consiglio" | "trasparenza", { url: string; aggiornataIl: string }>;
  schedaUrl: string;
  giunta: { nome: string; carica: string; deleghe: string | null; dal: string | null }[];
  cessati: { nome: string; carica: string; dal: string; al: string }[];
  trasparenza: Record<string, DocumentiTrasparenza>;
};

/** Stesso nome a meno di maiuscole, accenti e spazi ("Giarmana" e "Giarmanà"). */
export const chiaveNome = (n: string) =>
  n
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z]+/g, " ")
    .trim()
    .toUpperCase();

/**
 * La giunta in carica secondo il Comune. Del Ministero si tengono le liste e la
 * data di chi compare in entrambi (per il sindaco, la coalizione che lo ha eletto).
 */
export function giuntaInCarica(ministero: Persona[], verifica: Verifica): PersonaGiunta[] {
  const perNome = new Map(ministero.map((p) => [chiaveNome(p.nome), p]));
  return verifica.giunta.map((g) => {
    const m = perNome.get(chiaveNome(g.nome));
    return { nome: g.nome, carica: g.carica, organo: "giunta", deleghe: g.deleghe, liste: m?.liste ?? [], eletto: m?.eletto ?? null, inCaricaDal: g.dal ?? m?.inCaricaDal ?? null };
  });
}

/** Chi è nella giunta per il Ministero ma non per il Comune, e viceversa. */
export function differenzeGiunta(ministero: Persona[], verifica: Verifica) {
  const delMinistero = ministero.filter((p) => p.organo === "giunta");
  const comune = new Set(verifica.giunta.map((g) => chiaveNome(g.nome)));
  const min = new Set(delMinistero.map((p) => chiaveNome(p.nome)));
  return {
    soloMinistero: delMinistero.filter((p) => !comune.has(chiaveNome(p.nome))).map((p) => p.nome),
    soloComune: verifica.giunta.filter((g) => !min.has(chiaveNome(g.nome))).map((g) => g.nome),
  };
}

/** I documenti pubblicati per una persona, o null se il Comune non ha una sua scheda. */
export function documentiDi(nome: string, verifica: Verifica) {
  const k = chiaveNome(nome);
  const trovato = Object.entries(verifica.trasparenza).find(([n]) => chiaveNome(n) === k);
  if (!trovato) return null;
  const d = trovato[1];
  const voci: string[] = [];
  if (d.curriculum) voci.push("curriculum");
  if (d.dichiarazioni) voci.push(d.dichiarazioni === "senza anno" ? "dichiarazioni dei redditi e patrimoniali (senza anno)" : `dichiarazioni dei redditi e patrimoniali (ultime: ${d.dichiarazioni})`);
  if (d.attoNomina) voci.push("atto di nomina");
  return { ...d, url: verifica.schedaUrl + d.scheda, voci };
}

/** Quante persone hanno dichiarazioni con anno pari o successivo ad `anno`, e quante nessuna. */
export function riepilogoDichiarazioni(nomi: string[], verifica: Verifica, anno: number) {
  let recenti = 0;
  let nessuna = 0;
  for (const n of nomi) {
    const d = documentiDi(n, verifica);
    if (!d || !d.dichiarazioni) nessuna++;
    else if (/^\d{4}$/.test(d.dichiarazioni) && Number(d.dichiarazioni) >= anno) recenti++;
  }
  return { totale: nomi.length, recenti, nessuna };
}

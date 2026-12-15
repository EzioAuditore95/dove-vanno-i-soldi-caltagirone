// Procedure di scelta del contraente come le scrive ANAC (tipo_scelta_contraente),
// ridotte a poche voci leggibili. Funzione pura: i test la eseguono con Node.

export const PROCEDURE = {
  diretto: "Affidamento diretto",
  inHouse: "Affidamento a società in house",
  convenzione: "Adesione a convenzione o accordo quadro",
  negoziata: "Procedura negoziata",
  aperta: "Procedura aperta",
  ristretta: "Procedura ristretta",
  altra: "Altra procedura",
  nonIndicata: "Non indicata",
} as const;

/** Voce leggibile per la procedura ANAC. */
export function proceduraBreve(anac: string | null | undefined): string {
  const p = (anac ?? "").trim().toUpperCase();
  if (!p || p.startsWith("ND")) return PROCEDURE.nonIndicata;
  if (p.includes("ACCORDO QUADRO") || p.includes("CONVENZIONE")) return PROCEDURE.convenzione;
  if (p.includes("IN HOUSE")) return PROCEDURE.inHouse;
  if (p.startsWith("AFFIDAMENTO DIRETTO")) return PROCEDURE.diretto;
  if (p.startsWith("PROCEDURA NEGOZIATA")) return PROCEDURE.negoziata;
  if (p === "PROCEDURA APERTA") return PROCEDURE.aperta;
  if (p === "PROCEDURA RISTRETTA") return PROCEDURE.ristretta;
  return PROCEDURE.altra;
}

/** Lavori, servizi o forniture, come ANAC scrive l'oggetto principale del contratto. */
export function contrattoBreve(anac: string | null | undefined): string {
  const c = (anac ?? "").trim().toUpperCase();
  if (c === "LAVORI") return "Lavori";
  if (c === "SERVIZI") return "Servizi";
  if (c === "FORNITURE") return "Forniture";
  return "Non indicato";
}

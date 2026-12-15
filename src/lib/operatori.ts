// Operatori economici degli appalti: ANAC e la copia del progetto originale
// possono dare allo stesso operatore più righe (codici diversi, nome scritto in
// modo diverso: "windtre" e "WIND TRE S.P.A."). Qui le righe con lo stesso nome,
// a meno di maiuscole, punteggiatura, accenti e forma societaria, diventano una.
//
// Funzione pura: i test la eseguono con Node.

export type RigaOperatore = { nome: string; aggiudicazioni: number; importoAttribuitoCentesimi: number | null };

export type Operatore = {
  nome: string;
  aggiudicazioni: number;
  importoAttribuitoCentesimi: number;
  /** Quante righe della fonte sono state unite in questa. */
  righe: number;
  /** I nomi con cui compare nella fonte, se più di uno. */
  varianti: string[];
};

/** Nomi che non identificano un operatore: non si uniscono mai tra loro. */
const SENZA_NOME = /^(denominazione non disponibile|non identificato)/i;

// Forme societarie in fondo al nome, già senza spazi e punteggiatura.
const FORMA = /(SOCIETAPERAZIONI|SOCIETAARESPONSABILITALIMITATASEMPLIFICATA|SOCIETAARESPONSABILITALIMITATA|SPA|SRLS|SRL|SNC|SAS|SCARL|SCRL)$/;

/** Chiave con cui si riconosce lo stesso operatore; null se il nome non identifica nessuno. */
export function chiaveOperatore(nome: string): string | null {
  if (!nome.trim() || SENZA_NOME.test(nome.trim())) return null;
  let k = nome
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  // Una sola forma societaria: "SRL" non deve mangiare la fine di un nome come "SRLS".
  const m = k.match(FORMA);
  if (m && k.length > m[0].length) k = k.slice(0, -m[0].length);
  return k;
}

/** Unisce le righe dello stesso operatore. Il nome mostrato è il più completo (il più lungo, che di solito ha la forma societaria). */
export function unisciOperatori(righe: RigaOperatore[]): Operatore[] {
  const gruppi = new Map<string, RigaOperatore[]>();
  righe.forEach((r, i) => {
    const k = chiaveOperatore(r.nome) ?? `#${i}`;
    gruppi.set(k, [...(gruppi.get(k) ?? []), r]);
  });
  return [...gruppi.values()].map((g) => {
    const principale = [...g].sort((a, b) => b.nome.length - a.nome.length || b.aggiudicazioni - a.aggiudicazioni)[0];
    const varianti = [...new Set(g.map((r) => r.nome))];
    return {
      nome: principale.nome,
      aggiudicazioni: g.reduce((s, r) => s + r.aggiudicazioni, 0),
      importoAttribuitoCentesimi: g.reduce((s, r) => s + (r.importoAttribuitoCentesimi ?? 0), 0),
      righe: g.length,
      varianti: varianti.length > 1 ? varianti : [],
    };
  });
}

/** Nome da mostrare per un nome della fonte: quello dell'operatore unito, se c'è. */
export function nomeOperatore(operatori: Operatore[]): (nome: string) => string {
  const perChiave = new Map<string, string>();
  for (const o of operatori) {
    const k = chiaveOperatore(o.nome);
    if (k) perChiave.set(k, o.nome);
  }
  return (nome) => {
    const k = chiaveOperatore(nome);
    return (k && perChiave.get(k)) || nome;
  };
}

/** Parte dell'indirizzo della scheda di un operatore: il nome in minuscolo, con i trattini. */
export function slugOperatore(nome: string): string {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

/** Indirizzi delle schede, uno per operatore con un nome; due nomi con lo stesso indirizzo prendono -2, -3... */
export function slugOperatori(operatori: Operatore[]): Map<string, string> {
  const out = new Map<string, string>();
  const usati = new Set<string>();
  for (const o of [...operatori].sort((a, b) => b.importoAttribuitoCentesimi - a.importoAttribuitoCentesimi || a.nome.localeCompare(b.nome))) {
    if (!chiaveOperatore(o.nome)) continue;
    const base = slugOperatore(o.nome) || "operatore";
    let s = base;
    for (let i = 2; usati.has(s); i++) s = `${base}-${i}`;
    usati.add(s);
    out.set(o.nome, s);
  }
  return out;
}

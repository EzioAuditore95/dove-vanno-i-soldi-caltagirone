// Feedback dei cittadini: ogni messaggio del modulo /feedback diventa una issue
// pubblica nella repository del sito su GitHub. Qui c'è la parte senza rete:
// controllo dei campi e testo della issue (lo prova tests/feedback.test.mjs).
// L'invio è in src/app/api/feedback/route.ts.
//
// Le issue sono pubbliche: il modulo non chiede nome né email e il testo arriva
// su GitHub così com'è scritto, con le menzioni (@nome) disattivate.

export const TIPI_FEEDBACK = {
  errore: "Un dato sbagliato o che non torna",
  proposta: "Un'idea o qualcosa che manca",
  domanda: "Una domanda",
  sito: "Il sito non funziona bene",
  altro: "Altro",
} as const;

export type TipoFeedback = keyof typeof TIPI_FEEDBACK;

export const LIMITI_FEEDBACK = { messaggioMin: 10, messaggioMax: 3000, paginaMax: 200 } as const;

/** Sotto questo tempo (dall'apertura della pagina all'invio) il modulo l'ha compilato un programma. */
export const TEMPO_MINIMO_MS = 3000;

export type Feedback = { tipo: TipoFeedback; messaggio: string; pagina: string | null };

export type Esito = { ok: true; feedback: Feedback } | { ok: false; errore: string; spam?: boolean };

/**
 * Controlla quello che arriva dal modulo. `trappola` è un campo nascosto che le
 * persone non vedono: se è pieno lo ha riempito un programma. `apertoDaMs` è da
 * quanto tempo la pagina era aperta.
 */
export function controllaFeedback(dati: unknown): Esito {
  if (!dati || typeof dati !== "object") return { ok: false, errore: "Richiesta non valida." };
  const d = dati as Record<string, unknown>;
  if (typeof d.trappola === "string" && d.trappola.trim() !== "") return { ok: false, errore: "Richiesta non valida.", spam: true };
  if (typeof d.apertoDaMs !== "number" || d.apertoDaMs < TEMPO_MINIMO_MS) {
    return { ok: false, errore: "Invio troppo veloce: aspetta qualche secondo e riprova.", spam: true };
  }
  const tipo = typeof d.tipo === "string" && d.tipo in TIPI_FEEDBACK ? (d.tipo as TipoFeedback) : null;
  if (!tipo) return { ok: false, errore: "Scegli di che cosa vuoi parlarci." };
  const messaggio = typeof d.messaggio === "string" ? d.messaggio.replace(/\r\n?/g, "\n").trim() : "";
  if (messaggio.length < LIMITI_FEEDBACK.messaggioMin) return { ok: false, errore: "Scrivi qualche parola in più nel messaggio." };
  if (messaggio.length > LIMITI_FEEDBACK.messaggioMax) {
    return { ok: false, errore: `Il messaggio è troppo lungo: al massimo ${LIMITI_FEEDBACK.messaggioMax} caratteri.` };
  }
  return { ok: true, feedback: { tipo, messaggio, pagina: paginaDelSito(d.pagina) } };
}

/** Solo un percorso del sito ("/appalti", "/cosa-non-va/x"): niente indirizzi esterni né parametri. */
export function paginaDelSito(valore: unknown): string | null {
  if (typeof valore !== "string") return null;
  const p = valore.trim().split(/[?#]/)[0];
  if (!/^\/[a-z0-9\-/]*$/i.test(p) || p.startsWith("//") || p.length > LIMITI_FEEDBACK.paginaMax) return null;
  return p;
}

/** Spegne menzioni (@nome) e riferimenti a squadre, che su GitHub manderebbero notifiche a sconosciuti. */
export function senzaMenzioni(testo: string): string {
  return testo.replace(/@(?=[\w-])/g, "@\u200b");
}

/** Titolo, testo ed etichette della issue. `sito` è l'indirizzo pubblico, per il link alla pagina. */
export function issueDaFeedback(f: Feedback, sito: string, { quando = new Date(), manuale = false } = {}) {
  const primaRiga = senzaMenzioni(f.messaggio.split("\n")[0]).replace(/\s+/g, " ").trim();
  const breve = primaRiga.length > 70 ? `${primaRiga.slice(0, 67).trimEnd()}…` : primaRiga;
  const citato = senzaMenzioni(f.messaggio)
    .split("\n")
    .map((r) => (r ? `> ${r}` : ">"))
    .join("\n");
  const righe = [
    `**Tipo:** ${TIPI_FEEDBACK[f.tipo]}`,
    `**Pagina:** ${f.pagina ? `[${f.pagina}](${sito}${f.pagina})` : "non indicata"}`,
    `**Inviato il:** ${quando.toISOString().slice(0, 10)}`,
    "",
    citato,
    "",
    "---",
    manuale
      ? "_Preparato dal modulo «Scrivici» del sito._"
      : "_Messaggio lasciato da un visitatore con il modulo «Scrivici» del sito: chi scrive non ha un account GitHub collegato e non riceve le risposte._",
  ];
  return { title: `[${f.tipo}] ${breve}`, body: righe.join("\n"), labels: ["feedback", `feedback: ${f.tipo}`] };
}

/** "proprietario/nome" da un link alla repository su GitHub, o null. */
export function repoDaUrl(url: string | null | undefined): string | null {
  const m = url?.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  return m ? `${m[1]}/${m[2]}` : null;
}

/** Link per aprire a mano una issue già compilata, quando l'invio dal sito non è attivo. */
export function linkNuovaIssue(repo: string, f: Feedback, sito: string): string {
  const { title, body } = issueDaFeedback(f, sito, { manuale: true });
  const q = new URLSearchParams({ title, body, labels: "feedback" });
  return `https://github.com/${repo}/issues/new?${q}`;
}

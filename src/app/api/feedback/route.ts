// Riceve i messaggi del modulo /feedback e li pubblica come issue nella
// repository del sito su GitHub (sito.repository in scripts/comune.config.json).
// Serve la variabile d'ambiente FEEDBACK_GITHUB_TOKEN: un token "fine-grained"
// limitato a quella repository, con il solo permesso Issues in scrittura.
// Senza token risponde 503 e dà il link per aprire la issue a mano.
import { controllaFeedback, issueDaFeedback, linkNuovaIssue, repoDaUrl } from "@/lib/feedback";
import { REPOSITORY, SITE_URL } from "@/lib/sito";

const REPO = repoDaUrl(REPOSITORY);
const DIMENSIONE_MAX = 16_000; // byte della richiesta

// Limite di invii per indirizzo, nella memoria della singola istanza: frena chi
// insiste, non è una difesa completa (su Vercel le istanze sono più d'una).
const FINESTRA_MS = 10 * 60_000;
const INVII_PER_FINESTRA = 5;
const invii = new Map<string, number[]>();

function troppiInvii(chi: string, ora: number): boolean {
  const recenti = (invii.get(chi) ?? []).filter((t) => ora - t < FINESTRA_MS);
  if (invii.size > 5000) invii.clear();
  invii.set(chi, [...recenti, ora]);
  return recenti.length >= INVII_PER_FINESTRA;
}

const risposta = (stato: number, dati: Record<string, unknown>) => Response.json(dati, { status: stato, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  // Solo dal modulo del sito stesso: il browser manda sempre Origin con fetch POST.
  const origine = request.headers.get("origin");
  if (origine && origine !== new URL(request.url).origin && origine !== SITE_URL) return risposta(403, { errore: "Richiesta non valida." });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return risposta(415, { errore: "Richiesta non valida." });

  const testo = await request.text();
  if (testo.length > DIMENSIONE_MAX) return risposta(413, { errore: "Il messaggio è troppo lungo." });
  let dati: unknown;
  try {
    dati = JSON.parse(testo);
  } catch {
    return risposta(400, { errore: "Richiesta non valida." });
  }

  const esito = controllaFeedback(dati);
  // A un programma che compila il campo trappola si risponde come se fosse andata bene.
  if (!esito.ok) return esito.spam && esito.errore === "Richiesta non valida." ? risposta(200, { ok: true }) : risposta(400, { errore: esito.errore });

  const chi = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "sconosciuto";
  if (troppiInvii(chi, Date.now())) return risposta(429, { errore: "Hai già inviato diversi messaggi: riprova tra qualche minuto." });

  const token = process.env.FEEDBACK_GITHUB_TOKEN;
  if (!token || !REPO) {
    return risposta(503, {
      errore: "L'invio dal sito non è ancora attivo.",
      ...(REPO && { link: linkNuovaIssue(REPO, esito.feedback, SITE_URL) }),
    });
  }

  const issue = issueDaFeedback(esito.feedback, SITE_URL);
  const crea = (corpo: object) =>
    fetch(`https://api.github.com/repos/${REPO}/issues`, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "modulo-feedback-sito",
      },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(10_000),
    });
  try {
    let r = await crea(issue);
    // Se il token non può mettere le etichette, si riprova senza.
    if (r.status === 422 || r.status === 403) r = await crea({ title: issue.title, body: issue.body });
    if (!r.ok) {
      console.error(`Feedback: GitHub ha risposto ${r.status}`);
      return risposta(502, { errore: "Non siamo riusciti a salvare il messaggio. Riprova più tardi." });
    }
    const { html_url } = (await r.json()) as { html_url?: string };
    return risposta(201, { ok: true, link: html_url });
  } catch (e) {
    console.error("Feedback: GitHub non raggiungibile", e);
    return risposta(502, { errore: "Non siamo riusciti a salvare il messaggio. Riprova più tardi." });
  }
}

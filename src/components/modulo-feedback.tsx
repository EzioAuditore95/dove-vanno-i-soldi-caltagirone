"use client";

import { Suspense, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LIMITI_FEEDBACK, paginaDelSito, TIPI_FEEDBACK, type TipoFeedback } from "@/lib/feedback";

type Stato =
  | { fase: "scrittura" }
  | { fase: "invio" }
  | { fase: "inviato"; link?: string }
  | { fase: "errore"; errore: string; link?: string };

/** La pagina da cui si arriva (/feedback?pagina=/appalti): letta dall'indirizzo, quindi dentro Suspense. */
function CampoPaginaDaIndirizzo() {
  const pagina = paginaDelSito(useSearchParams().get("pagina")) ?? "";
  return <CampoPagina valore={pagina} />;
}

function CampoPagina({ valore }: { valore: string }) {
  return (
    <label className="fb-campo">
      <span>Pagina del sito (facoltativo)</span>
      <input className="input fb-input" name="pagina" defaultValue={valore} placeholder="/appalti" maxLength={LIMITI_FEEDBACK.paginaMax} />
    </label>
  );
}

/** Modulo «Scrivici»: il messaggio diventa una issue pubblica su GitHub (vedi /api/feedback). */
export function ModuloFeedback({ repository }: { repository: string | null }) {
  const [stato, setStato] = useState<Stato>({ fase: "scrittura" });
  const [lunghezza, setLunghezza] = useState(0);
  // Quando è stata aperta la pagina: chi invia in meno di 3 secondi è un programma.
  const aperto = useRef<number | null>(null);
  const segnaApertura = () => {
    aperto.current ??= Date.now();
  };

  if (stato.fase === "inviato") {
    return (
      <div className="fb-esito" role="status">
        <p>
          <strong>Grazie, messaggio ricevuto.</strong> Lo leggiamo e, se serve, correggiamo il sito.
        </p>
        {stato.link && (
          <p>
            È pubblicato qui, dove trovi anche l&apos;eventuale risposta: <a href={stato.link}>il tuo messaggio su GitHub</a>.
          </p>
        )}
        <div className="share">
          <button type="button" onClick={() => setStato({ fase: "scrittura" })}>
            Scrivi un altro messaggio
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="fb-form"
      onFocus={segnaApertura}
      onPointerDown={segnaApertura}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setStato({ fase: "invio" });
        try {
          const r = await fetch("/api/feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tipo: f.get("tipo"),
              messaggio: f.get("messaggio"),
              pagina: f.get("pagina"),
              trappola: f.get("sito_web"),
              apertoDaMs: aperto.current ? Date.now() - aperto.current : 0,
            }),
          });
          const dati = (await r.json().catch(() => ({}))) as { ok?: boolean; errore?: string; link?: string };
          if (r.ok && dati.ok) setStato({ fase: "inviato", link: dati.link });
          else setStato({ fase: "errore", errore: dati.errore ?? "Qualcosa non ha funzionato. Riprova più tardi.", link: dati.link });
        } catch {
          setStato({ fase: "errore", errore: "Connessione non riuscita. Controlla la rete e riprova." });
        }
      }}
    >
      <fieldset className="fb-tipi">
        <legend>Di che cosa vuoi parlarci?</legend>
        {(Object.entries(TIPI_FEEDBACK) as [TipoFeedback, string][]).map(([valore, etichetta], i) => (
          <label key={valore}>
            <input type="radio" name="tipo" value={valore} required defaultChecked={i === 0} /> {etichetta}
          </label>
        ))}
      </fieldset>

      <label className="fb-campo">
        <span>Il tuo messaggio</span>
        <textarea
          className="input fb-input"
          name="messaggio"
          rows={7}
          required
          minLength={LIMITI_FEEDBACK.messaggioMin}
          maxLength={LIMITI_FEEDBACK.messaggioMax}
          aria-describedby="fb-avviso fb-conta"
          onChange={(e) => setLunghezza(e.currentTarget.value.length)}
        />
        <span className="note" id="fb-conta">
          {lunghezza} su {LIMITI_FEEDBACK.messaggioMax} caratteri
        </span>
      </label>

      <Suspense fallback={<CampoPagina valore="" />}>
        <CampoPaginaDaIndirizzo />
      </Suspense>

      {/* Campo trappola: nascosto alle persone, lo riempiono solo i programmi che inviano spam. */}
      <div className="fb-trappola" aria-hidden="true">
        <label>
          Sito web <input name="sito_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <p className="fb-avviso" id="fb-avviso">
        <strong>Il messaggio sarà pubblico</strong>
        {repository ? (
          <>
            {" "}
            nella <a href={`${repository}/issues?q=label%3Afeedback`}>pagina delle segnalazioni del progetto su GitHub</a>
          </>
        ) : null}
        . Non chiediamo nome né email: non scrivere dati personali tuoi o di altri (nomi, indirizzi, telefoni). Su GitHub arriva solo
        quello che scrivi qui.
      </p>

      {stato.fase === "errore" && (
        <p className="fb-errore" role="alert">
          {stato.errore}
          {stato.link && (
            <>
              {" "}
              Puoi aprirlo tu su GitHub, già compilato: <a href={stato.link}>apri la segnalazione</a>.
            </>
          )}
        </p>
      )}

      <div>
        <button type="submit" className="btn btn-primary" disabled={stato.fase === "invio"}>
          {stato.fase === "invio" ? "Invio in corso…" : "Invia il messaggio"}
        </button>
      </div>
    </form>
  );
}

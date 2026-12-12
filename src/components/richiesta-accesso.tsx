"use client";

import { useState } from "react";
import type { Richiesta } from "@/lib/accesso-civico";
import { Spiega } from "@/components/spiega";

/** Testo pronto della richiesta di accesso civico: si copia o si apre nella posta. Il sito non invia nulla. */
export function RichiestaAccesso({ richiesta, pec, moduloUrl }: { richiesta: Richiesta; pec: string; moduloUrl: string }) {
  const [copiato, setCopiato] = useState(false);

  return (
    <div className="richiesta">
      <p>
        Chiunque può chiedere al Comune dati e documenti, senza motivare la richiesta: è l&apos;<strong><Spiega id="accesso-civico">accesso civico
        generalizzato</Spiega></strong> (art. 5, comma 2, D.Lgs. 33/2013). Il Comune deve rispondere entro 30 giorni. Qui sotto trovi il
        testo già pronto: completa le parti tra parentesi quadre e invialo dalla tua posta alla PEC del Comune, <strong>{pec}</strong>.
      </p>
      <textarea readOnly value={richiesta.testo} rows={14} aria-label="Testo della richiesta di accesso civico" onFocus={(e) => e.currentTarget.select()} />
      <div className="share" role="group" aria-label="Usa la richiesta">
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(richiesta.testo);
              setCopiato(true);
              setTimeout(() => setCopiato(false), 2500);
            } catch {
              window.prompt("Copia il testo:", richiesta.testo);
            }
          }}
        >
          {copiato ? "Testo copiato ✓" : "Copia il testo"}
        </button>
        <a className="button" href={richiesta.mailto}>
          Apri nella tua posta
        </a>
        <a className="button" href={moduloUrl}>
          Modulo del Comune
        </a>
      </div>
      <p className="note">
        Con una casella normale la PEC potrebbe non accettare il messaggio: in quel caso inviala dalla tua PEC o usa il modulo del
        Comune. Il sito non vede né conserva quello che scrivi.
      </p>
    </div>
  );
}

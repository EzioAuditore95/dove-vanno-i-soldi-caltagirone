"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { numero } from "@/lib/format";
import { cerca, type VoceRicerca } from "@/lib/ricerca";

/** Elenchi con la loro ricerca: la stessa parola si può cercare anche lì dentro. */
const ELENCHI = [
  ["/appalti", "tra le aggiudicazioni degli appalti"],
  ["/pnrr", "tra i progetti PNRR"],
  ["/fondi-europei", "tra i progetti dei fondi europei"],
] as const;

/**
 * Ricerca in tutto il sito. Senza JavaScript il modulo manda a /cerca?q=…; con
 * JavaScript i risultati compaiono mentre si scrive e la parola resta
 * nell'indirizzo, così la ricerca si può condividere.
 */
export function Ricerca() {
  const [q, setQ] = useState("");
  const [indice, setIndice] = useState<VoceRicerca[] | null>(null);
  const [errore, setErrore] = useState(false);
  const letto = useRef(false);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let annullato = false;
    fetch("/cerca/indice.json")
      .then((r) => (r.ok ? (r.json() as Promise<VoceRicerca[]>) : Promise.reject(new Error(String(r.status)))))
      .then((v) => !annullato && setIndice(v))
      .catch(() => !annullato && setErrore(true));
    return () => {
      annullato = true;
    };
  }, []);

  // All'apertura legge la parola dall'indirizzo; poi ve la riscrive.
  useEffect(() => {
    if (!letto.current) {
      letto.current = true;
      const daUrl = new URLSearchParams(window.location.search).get("q");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- l'indirizzo si legge solo nel browser, dopo il primo disegno
      if (daUrl) setQ(daUrl);
      else campo.current?.focus();
      return;
    }
    const p = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${p}`);
  }, [q]);

  const risultati = useMemo(() => (indice ? cerca(indice, q) : []), [indice, q]);
  const parola = q.trim();

  return (
    <div className="ricerca">
      <form role="search" action="/cerca" onSubmit={(e) => e.preventDefault()} className="ricerca-modulo">
        <label htmlFor="cerca-q">Cosa cerchi?</label>
        <input
          ref={campo}
          id="cerca-q"
          name="q"
          type="search"
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Per esempio: TARI, mutui, scuola, mediana…"
          autoComplete="off"
          enterKeyHint="search"
        />
      </form>

      <p className="tc-conteggio" aria-live="polite">
        {errore
          ? "Non riesco a scaricare l'indice della ricerca: ricarica la pagina per riprovare."
          : !parola
            ? "Scrivi almeno una parola."
            : !indice
              ? "Sto preparando la ricerca…"
              : risultati.length === 0
                ? `Nessun risultato per «${parola}».`
                : `${numero(risultati.length)} ${risultati.length === 1 ? "risultato" : "risultati"}${risultati.length === 50 ? " (i primi 50)" : ""} per «${parola}».`}
      </p>

      {risultati.length > 0 && (
        <ul className="ricerca-risultati">
          {risultati.map((v) => (
            <li key={`${v.tipo}${v.url}${v.titolo}`}>
              <Link href={v.url}>
                <span className="tag">{v.tipo}</span>
                <strong>{v.titolo}</strong>
                {v.testo && <span className="ricerca-testo">{v.testo}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {parola && (
        <div className="panel ricerca-elenchi">
          <p>
            <strong>Cerca «{parola}» anche dentro gli elenchi completi:</strong>
          </p>
          <ul>
            {ELENCHI.map(([href, testo]) => (
              <li key={href}>
                <Link href={`${href}?q=${encodeURIComponent(parola)}#elenco`}>{testo} →</Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

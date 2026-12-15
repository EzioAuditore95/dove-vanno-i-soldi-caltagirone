import Link from "next/link";
import { useId } from "react";
import { DOMANDE } from "@/lib/faq";

const PER_ID = new Map(DOMANDE.map((d) => [d.id, d]));

/**
 * Un termine tecnico, lasciato com'è, che apre la sua spiegazione sul posto:
 * un riquadro (popover del browser, senza JavaScript) con la domanda, il primo
 * paragrafo della risposta e il link alla risposta completa in /domande.
 * Così chi legge non perde il punto in cui era, anche sul telefono.
 * Uso: <Spiega id="mediana">mediana</Spiega>. Senza figli mostra l'id.
 * Tutto è fatto di <span>: il termine sta spesso dentro un paragrafo.
 */
export function Spiega({ id, children }: { id: string; children?: React.ReactNode }) {
  const d = PER_ID.get(id);
  if (!d) throw new Error(`Spiega: nessuna domanda con id «${id}» in src/lib/faq.ts`);
  const riquadro = `spiega-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <>
      <button type="button" className="spiega" popoverTarget={riquadro} aria-haspopup="dialog">
        {children ?? id}
      </button>
      <span id={riquadro} popover="auto" role="dialog" aria-label={d.domanda} className="spiega-riquadro">
        <span className="spiega-domanda">{d.domanda}</span>
        <span className="spiega-risposta">{d.risposta[0]}</span>
        <span className="spiega-azioni">
          <Link href={`/domande#${id}`}>Leggi tutta la risposta →</Link>
          <button type="button" className="spiega-chiudi" popoverTarget={riquadro} popoverTargetAction="hide">
            Chiudi
          </button>
        </span>
      </span>
    </>
  );
}

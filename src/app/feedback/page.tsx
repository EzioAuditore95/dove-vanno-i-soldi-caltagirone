import type { Metadata } from "next";
import Link from "next/link";
import { ModuloFeedback } from "@/components/modulo-feedback";
import { CITTA } from "@/lib/comune";
import { REPOSITORY } from "@/lib/sito";

export const metadata: Metadata = {
  title: "Scrivici: segnala un errore o proponi un'idea",
  description: `Hai trovato un dato che non torna o vuoi proporre qualcosa per il sito sui soldi pubblici di ${CITTA.nome}? Scrivici, senza registrarti.`,
};

export default function FeedbackPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Il tuo parere</p>
        <h1>Scrivici</h1>
        <p className="lead">
          Un numero che non torna, una pagina che non si capisce, un dato che manca o un&apos;idea: dicci cosa ne pensi. Non serve
          registrarsi. Leggiamo tutti i messaggi e le correzioni finiscono in <Link href="/novita">Cosa è cambiato</Link>.
        </p>
      </section>

      <section className="section" id="modulo">
        <ModuloFeedback repository={REPOSITORY} />
      </section>

      <section className="section" id="altro">
        <div className="section-head">
          <h2>Prima di scrivere</h2>
        </div>
        <ul>
          <li>
            Questo non è il sito del Comune: per una pratica, un reclamo o una domanda all&apos;ufficio scrivi al Comune di {CITTA.nome} alla
            PEC <strong>{CITTA.pec}</strong>.
          </li>
          <li>
            Per chiedere al Comune dati o documenti che non sono pubblicati c&apos;è l&apos;accesso civico: in{" "}
            <Link href="/trasparenza">Cosa manca in Amministrazione trasparente</Link> trovi come fare.
          </li>
          <li>
            Le risposte alle domande più comuni sono in <Link href="/domande">Domande frequenti</Link>; da dove vengono i numeri è spiegato
            in <Link href="/fonti">Fonti e metodo</Link>.
          </li>
        </ul>
      </section>
    </div>
  );
}

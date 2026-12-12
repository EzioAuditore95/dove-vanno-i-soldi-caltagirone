import type { Metadata } from "next";
import Link from "next/link";
import { CITTA } from "@/lib/comune";
import { DOMANDE, FAQ } from "@/lib/faq";

export const metadata: Metadata = {
  title: "Domande frequenti",
  description: "Cosa vogliono dire i termini tecnici usati nel sito: SIOPE, cassa, partite di giro, mediana, dissesto, titoli del bilancio, PNRR, appalti, tasse.",
};

// Dati strutturati FAQPage, perché i motori di ricerca riconoscano domande e risposte.
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: DOMANDE.map((d) => ({
    "@type": "Question",
    name: d.domanda,
    acceptedAnswer: { "@type": "Answer", text: d.risposta.join(" ") },
  })),
};

export default function DomandePage() {
  return (
    <div className="wrap">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="hero">
        <p className="kicker">Domande frequenti</p>
        <h1>Cosa vogliono dire queste parole</h1>
        <p className="lead">
          Nel sito usiamo i termini tecnici delle fonti ufficiali, gli stessi che trovi nei bilanci e negli atti del Comune di {CITTA.nome}. Qui
          li spieghiamo. Nelle pagine, i termini sottolineati a puntini portano alla loro risposta.
        </p>
      </section>

      <nav className="section faq-indice" aria-label="Argomenti">
        <ul>
          {FAQ.map((g) => (
            <li key={g.id}>
              <a href={`#${g.id}`}>{g.titolo}</a>
            </li>
          ))}
        </ul>
      </nav>

      {FAQ.map((g) => (
        <section key={g.id} className="section" aria-labelledby={g.id}>
          <h2 id={g.id}>{g.titolo}</h2>
          <div className="faq">
            {g.domande.map((d) => (
              <article key={d.id} id={d.id} className="faq-voce">
                <h3>
                  <a href={`#${d.id}`}>{d.domanda}</a>
                </h3>
                {d.risposta.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
                {d.vedi && (
                  <p className="faq-vedi">
                    Nel sito: <Link href={d.vedi.href}>{d.vedi.testo} →</Link>
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}

      <section className="section">
        <p className="lead" style={{ fontSize: 15 }}>
          Manca un termine o una risposta non è chiara? Le fonti e i limiti di ogni dato sono in <Link href="/fonti">Fonti e metodo</Link>.
        </p>
      </section>
    </div>
  );
}

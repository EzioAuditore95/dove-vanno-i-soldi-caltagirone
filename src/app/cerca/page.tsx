import type { Metadata } from "next";
import { Ricerca } from "@/components/ricerca";
import { CITTA } from "@/lib/dati";

export const metadata: Metadata = {
  title: "Cerca nel sito",
  description: `Cerca tra le pagine, le voci di bilancio, gli appalti, i progetti e le domande frequenti sui soldi pubblici di ${CITTA.nome}.`,
};

export default function CercaPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Cerca</p>
        <h1>Cerca nel sito</h1>
        <p className="lead">
          Una voce di bilancio, un&apos;impresa, un progetto, un amministratore o una parola che non conosci: scrivila qui.
        </p>
      </section>
      <Ricerca />
    </div>
  );
}

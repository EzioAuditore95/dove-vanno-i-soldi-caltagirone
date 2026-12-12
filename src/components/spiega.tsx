import Link from "next/link";
import { DOMANDE } from "@/lib/faq";

const PER_ID = new Map(DOMANDE.map((d) => [d.id, d]));

/**
 * Un termine tecnico, lasciato com'è, che porta alla sua risposta in /domande.
 * Uso: <Spiega id="mediana">mediana</Spiega>. Senza figli mostra l'id.
 */
export function Spiega({ id, children }: { id: string; children?: React.ReactNode }) {
  const d = PER_ID.get(id);
  if (!d) throw new Error(`Spiega: nessuna domanda con id «${id}» in src/lib/faq.ts`);
  return (
    <Link href={`/domande#${id}`} className="spiega" title={d.domanda}>
      {children ?? id}
    </Link>
  );
}

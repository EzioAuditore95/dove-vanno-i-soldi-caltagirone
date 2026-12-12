// Promemoria per chi cura il sito: cose che i dati automatici non possono
// aggiornare da soli. Funzione pura: il workflow mensile la chiama e apre una
// issue su GitHub per ogni promemoria, una sola volta (la chiave va in etichetta).

export type Curato = { id: string; titolo: string; prossimoControllo: string };

export type Promemoria = { chiave: string; titolo: string; corpo: string };

export type StatoPromemoria = {
  /** Data di oggi, AAAA-MM-GG. */
  oggi: string;
  /** ANNO_FISCALE di regole-fiscali.ts. */
  annoFiscale: number;
  /** Dataset curati a mano, con la data entro cui ricontrollarli. */
  curati: Curato[];
  /** Testo della home del catalogo OpenBDAP, o null se non ha risposto. */
  openBdap: string | null;
};

/** Le delibere su TARI e aliquote escono di solito entro luglio: da agosto l'anno fiscale va aggiornato. */
const MESE_DELIBERE = 8;

export function calcolaPromemoria(s: StatoPromemoria): Promemoria[] {
  const out: Promemoria[] = [];
  const anno = Number(s.oggi.slice(0, 4));
  const mese = Number(s.oggi.slice(5, 7));

  if (s.annoFiscale < anno && mese >= MESE_DELIBERE) {
    out.push({
      chiave: `regole-fiscali-${anno}`,
      titolo: `Aggiornare le regole fiscali al ${anno}`,
      corpo: [
        `Il calcolatore usa ancora le regole del ${s.annoFiscale} (\`ANNO_FISCALE\` in \`src/lib/regole-fiscali.ts\`).`,
        "",
        "Da controllare sul portale del Dipartimento delle Finanze e sull'albo del Comune:",
        `- delibera TARI ${anno} (tariffe domestiche, allegato con il riepilogo);`,
        `- prospetto IMU ${anno};`,
        `- addizionale comunale e regionale IRPEF ${anno};`,
        "- scaglioni IRPEF nazionali.",
        "",
        "Poi aggiornare i valori con la loro fonte, `ANNO_FISCALE` e i test in `tests/calcolatore.test.mjs`.",
      ].join("\n"),
    });
  }

  for (const c of s.curati) {
    if (c.prossimoControllo <= s.oggi) {
      out.push({
        chiave: `ricontrollo-${c.id}-${c.prossimoControllo}`,
        titolo: `Ricontrollare «${c.titolo}»`,
        corpo: [
          `Il file \`src/data/<comune>/${c.id}.json\` è curato a mano e andava ricontrollato entro il ${c.prossimoControllo}.`,
          "",
          "Cercare atti nuovi nelle fonti citate nel file, aggiornarlo e spostare `curato.prossimoControllo` in avanti.",
          "Il test del file fallisce un anno dopo la scadenza.",
        ].join("\n"),
      });
    }
  }

  if (s.openBdap !== null && !/manutenzione/i.test(s.openBdap)) {
    out.push({
      chiave: "openbdap-disponibile",
      titolo: "Il catalogo OpenBDAP sembra di nuovo disponibile",
      corpo: [
        "La home di https://openbdap.rgs.mef.gov.it/ non parla più di manutenzione.",
        "",
        "Se il catalogo open data risponde, si può aggiungere la spesa per missione e programma dai rendiconti (fase 4f del piano).",
      ].join("\n"),
    });
  }

  return out;
}

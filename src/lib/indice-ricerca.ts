// Costruisce l'indice della ricerca dai dati del sito: pagine e sezioni, domande
// frequenti, punti di "Cosa non va", voci di bilancio, operatori degli appalti e
// amministratori. Gira solo al build (src/app/cerca/indice.json).
import { giuntaInCarica } from "./amministratori";
import { amministratori, amministratoriVerifica, operatoriAppalti, segnali, slugAppalti, ultimoAnnoEntrate, ultimoAnnoVoci } from "./dati";
import { DOMANDE } from "./faq";
import { euro, euroCompatto, numero } from "./format";
import type { VoceRicerca } from "./ricerca";
import { SEZIONI } from "./sezioni";

export function indiceRicerca(): VoceRicerca[] {
  const indice: VoceRicerca[] = [];

  for (const s of SEZIONI) indice.push({ tipo: "Pagina", titolo: s.titolo, url: s.url, parole: s.parole });

  for (const s of segnali) {
    indice.push({ tipo: "Cosa non va", titolo: s.titolo, testo: s.dato, url: `/cosa-non-va/${s.id}`, parole: `${s.area} ${s.spiegazione}` });
  }

  for (const d of DOMANDE) indice.push({ tipo: "Domanda", titolo: d.domanda, testo: d.risposta[0], url: `/domande#${d.id}` });

  // Voci di bilancio dell'ultimo anno: la pagina mostra le principali, la ricerca le trova tutte.
  const ve = ultimoAnnoEntrate;
  for (const v of ve.citta.voci) {
    if (!v.centesimi) continue;
    indice.push({ tipo: "Voce di bilancio", titolo: v.voce, testo: `Incassi ${ve.anno}: ${euroCompatto(v.centesimi / 100)}`, url: "/comune#entrate", parole: "entrata incasso" });
  }
  const vs = ultimoAnnoVoci;
  for (const v of vs.citta.voci) {
    if (!v.centesimi) continue;
    indice.push({ tipo: "Voce di bilancio", titolo: v.voce, testo: `Pagamenti ${vs.anno}: ${euroCompatto(v.centesimi / 100)}`, url: "/comune#voci", parole: "spesa pagamento uscita" });
  }

  for (const o of operatoriAppalti) {
    const slug = slugAppalti.get(o.nome);
    if (!slug) continue;
    indice.push({
      tipo: "Operatore",
      titolo: o.nome,
      testo: `${numero(o.aggiudicazioni)} ${o.aggiudicazioni === 1 ? "aggiudicazione" : "aggiudicazioni"}, ${euro(o.importoAttribuitoCentesimi / 100)}`,
      url: `/appalti/operatori/${slug}`,
      parole: `appalti ${o.varianti.join(" ")}`,
    });
  }

  const giunta = giuntaInCarica(amministratori.persone, amministratoriVerifica);
  const consiglio = amministratori.persone.filter((p) => p.organo === "consiglio");
  for (const p of [...giunta, ...consiglio]) {
    indice.push({ tipo: "Amministratore", titolo: p.nome, testo: p.carica, url: p.organo === "giunta" ? "/amministratori#giunta" : "/amministratori#consiglio" });
  }

  return indice;
}

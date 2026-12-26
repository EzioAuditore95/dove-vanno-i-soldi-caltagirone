// "Cosa è cambiato": confronta i dati della settimana prima con quelli nuovi e
// scrive i cambiamenti in parole semplici. Funzioni pure, usate dallo script
// scripts/registra-novita.mjs e dai test.
import { euroMln, numero } from "./format.ts";

export type Cambiamento = { area: string; testo: string; link: string };
export type VoceNovita = { data: string; cambiamenti: Cambiamento[] };
/** Una modifica al sito (pagina, funzione, correzione), dal registro curato a mano. */
export type NovitaSito = { testo: string; link?: string };
export type Giornata = { data: string; sito: NovitaSito[]; dati: Cambiamento[] };
type SegnaleMinimo = { id: string; titolo: string; dato: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON dei dataset, forme diverse per ognuno
type J = any;

const segno = (centesimi: number) => `${centesimi > 0 ? "+" : "−"}${euroMln(Math.abs(centesimi) / 100)}`;

/** Confronta due versioni dei dataset (per id) e dei punti critici. Ritorna i cambiamenti, vuoto se non cambia niente. */
export function confronta(prima: Record<string, J>, dopo: Record<string, J>, segnaliPrima: SegnaleMinimo[], segnaliDopo: SegnaleMinimo[], ipa: string): Cambiamento[] {
  const out: Cambiamento[] = [];

  // Dataset nuovi e periodi coperti.
  for (const [id, d] of Object.entries(dopo)) {
    const p = prima[id];
    if (!p) {
      out.push({ area: "Dati", testo: `Nuovi dati: ${d.titolo} (${d.fonte?.periodo ?? "periodo non indicato"}).`, link: "/dati" });
    } else if (p.fonte?.periodo !== d.fonte?.periodo && d.fonte?.periodo) {
      out.push({ area: "Dati", testo: `${d.titolo}: ora il periodo è «${d.fonte.periodo}».`, link: "/dati" });
    }
  }

  // Incassi e pagamenti SIOPE della città, anno per anno.
  for (const y of dopo.siope?.anni ?? []) {
    const x = prima.siope?.anni?.find((a: J) => a.anno === y.anno && a.tipo === y.tipo);
    const diff = y.citta.totaleCentesimi - (x?.citta.totaleCentesimi ?? 0);
    if (x && diff !== 0) {
      out.push({ area: "Il Comune", testo: `${y.tipo === "incassi" ? "Incassi" : "Pagamenti"} ${y.anno}: ${segno(diff)}, ora ${euroMln(y.citta.totaleCentesimi / 100)}.`, link: "/comune" });
    }
  }

  // Debito commerciale scaduto: un periodo nuovo per la città.
  const ultimoDebito = (d: J, ipa: string) => (d?.comuni ?? []).find((c: J) => c.ipa === ipa)?.debito?.filter((t: J) => t.centesimi !== null).at(-1) ?? null;
  {
    const a = ultimoDebito(prima.pagamenti, ipa);
    const b = ultimoDebito(dopo.pagamenti, ipa);
    if (b && (!a || a.periodo !== b.periodo || a.centesimi !== b.centesimi)) {
      out.push({ area: "Debiti", testo: `Debito verso i fornitori scaduto al ${b.periodo}: ${euroMln(b.centesimi / 100)}${a ? ` (prima ${euroMln(a.centesimi / 100)} al ${a.periodo})` : ""}.`, link: "/comune#pagamenti" });
    }
  }

  // Progetti PNRR e fondi europei: quanti sono e quanti conclusi.
  for (const [id, nome, link, concluso] of [
    ["pnrr", "PNRR", "/pnrr", (p: J) => p.stato === "Concluso"],
    ["opencoesione", "fondi europei", "/fondi-europei", (p: J) => /conclus/i.test(p.stato ?? "")],
  ] as const) {
    const a = prima[id]?.progetti;
    const b = dopo[id]?.progetti;
    if (!a || !b) continue;
    if (b.length !== a.length) out.push({ area: nome === "PNRR" ? "PNRR" : "Fondi europei", testo: `Progetti ${nome}: ${numero(b.length)} (prima ${numero(a.length)}).`, link });
    const ca = a.filter(concluso).length;
    const cb = b.filter(concluso).length;
    if (cb !== ca) out.push({ area: nome === "PNRR" ? "PNRR" : "Fondi europei", testo: `Progetti ${nome} conclusi: ${numero(cb)} (prima ${numero(ca)}).`, link });
  }

  // Appalti: nuove aggiudicazioni.
  const na = Number(prima.appalti?.riepilogo?.awardCount ?? 0);
  const nb = Number(dopo.appalti?.riepilogo?.awardCount ?? 0);
  if (prima.appalti && nb !== na) {
    out.push({ area: "Appalti", testo: `${nb > na ? `${numero(nb - na)} aggiudicazioni in più` : `${numero(na - nb)} aggiudicazioni in meno`}: ora ${numero(nb)}.`, link: "/appalti" });
  }

  // Punti critici comparsi, spariti o con un dato diverso.
  const idPrima = new Map(segnaliPrima.map((s) => [s.id, s]));
  const idDopo = new Set(segnaliDopo.map((s) => s.id));
  for (const s of segnaliDopo) {
    const p = idPrima.get(s.id);
    if (!p) out.push({ area: "Cosa non va", testo: `Nuovo punto critico: ${s.titolo} (${s.dato}).`, link: `/cosa-non-va/${s.id}` });
    else if (p.dato !== s.dato) out.push({ area: "Cosa non va", testo: `${s.titolo}: ora ${s.dato} (prima ${p.dato}).`, link: `/cosa-non-va/${s.id}` });
  }
  for (const s of segnaliPrima) {
    if (!idDopo.has(s.id)) out.push({ area: "Cosa non va", testo: `Non è più un punto critico: ${s.titolo}.`, link: "/cosa-non-va" });
  }

  return out;
}

/** Aggiunge una voce in testa al registro (al massimo `max` voci). Se non è cambiato niente, il registro resta com'è. */
export function aggiungi(registro: VoceNovita[], voce: VoceNovita, max = 52): VoceNovita[] {
  if (voce.cambiamenti.length === 0) return registro;
  return [voce, ...registro.filter((v) => v.data !== voce.data)].slice(0, max);
}

/**
 * Unisce i due registri (sito e dati) per giorno, dal più recente.
 * Un punto critico può sparire dopo essere stato registrato: la sua scheda non
 * esiste più, quindi il link porta all'elenco.
 */
export function perGiorno(sito: { data: string; novita: NovitaSito[] }[], dati: VoceNovita[], puntiAttuali: Iterable<string>): Giornata[] {
  const schede = new Set([...puntiAttuali].map((id) => `/cosa-non-va/${id}`));
  const link = (l: string) => (l.startsWith("/cosa-non-va/") && !schede.has(l) ? "/cosa-non-va" : l);
  const giorni = [...new Set([...sito, ...dati].map((v) => v.data))].sort().reverse();
  return giorni.map((g) => ({
    data: g,
    sito: (sito.find((v) => v.data === g)?.novita ?? []).map((n) => (n.link ? { ...n, link: link(n.link) } : n)),
    dati: (dati.find((v) => v.data === g)?.cambiamenti ?? []).map((c) => ({ ...c, link: link(c.link) })),
  }));
}

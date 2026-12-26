// "Cosa è cambiato": il confronto tra due versioni dei dati produce le righe
// attese, e nessuna voce quando non cambia niente.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { aggiungi, confronta, perGiorno } from "../src/lib/novita.ts";

const load = (name) => JSON.parse(readFileSync(new URL(`../src/data/comune/${name}.json`, import.meta.url), "utf8"));
const IPA = JSON.parse(readFileSync(new URL("../scripts/comune.config.json", import.meta.url), "utf8")).citta.ipa;
const copia = (o) => structuredClone(o);
const base = () => ({ siope: load("siope"), pagamenti: load("pagamenti"), pnrr: load("pnrr"), appalti: load("appalti"), opencoesione: load("opencoesione") });

test("stessi dati: nessun cambiamento e registro invariato", () => {
  const d = base();
  const c = confronta(d, copia(d), [], [], IPA);
  assert.deepEqual(c, []);
  const reg = [{ data: "2026-12-07", cambiamenti: [{ area: "Dati", testo: "x", link: "/" }] }];
  assert.equal(aggiungi(reg, { data: "2026-12-14", cambiamenti: c }), reg);
});

test("incassi, debito, progetti e appalti cambiati", () => {
  const prima = base();
  const dopo = copia(prima);
  const y = dopo.siope.anni.find((a) => a.tipo === "incassi" && !a.completo) ?? dopo.siope.anni.at(-1);
  y.citta.totaleCentesimi += 150_000_000;
  const cm = dopo.pagamenti.comuni.find((c) => c.ipa === IPA);
  cm.debito.push({ periodo: "31/12/2026", anno: 2026, completo: true, centesimi: 3_000_000_000, tipo: "comunicato dal Comune" });
  dopo.pnrr.progetti.push({ ...dopo.pnrr.progetti[0], cup: "X", stato: "Concluso" });
  dopo.appalti.riepilogo.awardCount = Number(prima.appalti.riepilogo.awardCount) + 3;

  const testi = confronta(prima, dopo, [], [], IPA).map((c) => c.testo);
  assert.ok(testi.some((t) => t.startsWith(`${y.tipo === "incassi" ? "Incassi" : "Pagamenti"} ${y.anno}: +1,5`)), testi.join("\n"));
  assert.ok(testi.some((t) => t.startsWith("Debito verso i fornitori scaduto al 31/12/2026: 30,0")));
  assert.ok(testi.some((t) => t.startsWith(`Progetti PNRR: ${prima.pnrr.progetti.length + 1}`)));
  assert.ok(testi.some((t) => t.startsWith("Progetti PNRR conclusi:")));
  assert.ok(testi.includes(`3 aggiudicazioni in più: ora ${Number(prima.appalti.riepilogo.awardCount) + 3}.`) || testi.some((t) => t.startsWith("3 aggiudicazioni in più")));
});

test("dataset nuovo, periodo cambiato e punti critici comparsi, spariti o aggiornati", () => {
  const prima = { voci: { titolo: "Voci", fonte: { periodo: "2024, 2025" } } };
  const dopo = { voci: { titolo: "Voci", fonte: { periodo: "2024, 2025, 2026" } }, entrate: { titolo: "Entrate", fonte: { periodo: "2026" } } };
  const sp = [
    { id: "a", titolo: "A", dato: "10 €" },
    { id: "b", titolo: "B", dato: "1 giorno" },
  ];
  const sd = [
    { id: "a", titolo: "A", dato: "12 €" },
    { id: "c", titolo: "C", dato: "5" },
  ];
  const c = confronta(prima, dopo, sp, sd, IPA);
  const testi = c.map((x) => x.testo);
  assert.ok(testi.includes("Nuovi dati: Entrate (2026)."));
  assert.ok(testi.includes("Voci: ora il periodo è «2024, 2025, 2026»."));
  assert.ok(testi.includes("A: ora 12 € (prima 10 €)."));
  assert.ok(testi.includes("Nuovo punto critico: C (5)."));
  assert.ok(testi.includes("Non è più un punto critico: B."));
  assert.equal(c.find((x) => x.testo.startsWith("Nuovo punto")).link, "/cosa-non-va/c");
});

test("il registro tiene al massimo 52 voci, la più recente in testa, una per giorno", () => {
  let reg = [];
  for (let i = 0; i < 60; i++) reg = aggiungi(reg, { data: `2026-01-${String(i).padStart(2, "0")}`, cambiamenti: [{ area: "x", testo: "y", link: "/" }] });
  assert.equal(reg.length, 52);
  assert.equal(reg[0].data, "2026-01-59");
  reg = aggiungi(reg, { data: "2026-01-59", cambiamenti: [{ area: "x", testo: "di nuovo", link: "/" }] });
  assert.equal(reg.filter((v) => v.data === "2026-01-59").length, 1);
  assert.equal(reg[0].cambiamenti[0].testo, "di nuovo");
});

test("il registro salvato ha la forma attesa", () => {
  const r = load("registro/novita");
  assert.equal(r.id, "novita");
  for (const v of r.voci) {
    assert.match(v.data, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(v.cambiamenti.length > 0);
    for (const c of v.cambiamenti) assert.ok(c.area && c.testo && c.link.startsWith("/"));
  }
});

test("sito e dati uniti per giorno, con i link ai punti critici spariti riportati all'elenco", () => {
  const sito = [{ data: "2026-12-10", novita: [{ testo: "s" }] }];
  const c = (link) => ({ area: "Cosa non va", testo: link, link });
  const g = perGiorno(sito, [{ data: "2026-12-12", cambiamenti: [c("/cosa-non-va/a"), c("/cosa-non-va/b"), c("/dati")] }, { data: "2026-12-10", cambiamenti: [c("/dati")] }], ["a"]);
  assert.deepEqual(g.map((x) => x.data), ["2026-12-12", "2026-12-10"]);
  assert.deepEqual(g[0].dati.map((x) => x.link), ["/cosa-non-va/a", "/cosa-non-va", "/dati"]);
  assert.equal(g[0].sito.length, 0);
  assert.equal(g[1].sito.length + g[1].dati.length, 2);
});

test("novità del sito: una voce per giorno, dalla più recente, con link a pagine e ancore che esistono", () => {
  const { voci } = load("registro/novita-sito");
  const date = voci.map((v) => v.data);
  assert.deepEqual(date, [...new Set(date)].sort().reverse());
  for (const v of voci) {
    assert.match(v.data, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(v.novita.length > 0);
    for (const n of v.novita) {
      assert.ok(n.testo);
      if (!n.link) continue;
      const [percorso, ancora] = n.link.split("#");
      if (percorso.startsWith("/cosa-non-va/")) continue; // scheda di un punto critico: la controlla controlla:sito
      const sorgente = readFileSync(new URL(`../src/app${percorso === "/" ? "" : percorso}/page.tsx`, import.meta.url), "utf8");
      if (ancora) assert.ok(sorgente.includes(`id="${ancora}"`), `${n.link}: ancora mancante`);
    }
  }
});

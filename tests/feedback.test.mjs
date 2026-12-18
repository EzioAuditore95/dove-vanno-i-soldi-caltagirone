// Modulo «Scrivici»: controllo dei campi, antispam e testo della issue su GitHub.
import assert from "node:assert/strict";
import { test } from "node:test";
import { controllaFeedback, issueDaFeedback, linkNuovaIssue, paginaDelSito, repoDaUrl, senzaMenzioni } from "../src/lib/feedback.ts";

const valido = { tipo: "errore", messaggio: "Il totale degli appalti 2024 non torna.", pagina: "/appalti", apertoDaMs: 20_000, trappola: "" };

test("accetta un messaggio normale", () => {
  const e = controllaFeedback(valido);
  assert.equal(e.ok, true);
  assert.deepEqual(e.feedback, { tipo: "errore", messaggio: valido.messaggio, pagina: "/appalti" });
});

test("scarta spam, invii troppo rapidi e campi sbagliati", () => {
  assert.equal(controllaFeedback({ ...valido, trappola: "http://spam" }).spam, true);
  assert.equal(controllaFeedback({ ...valido, apertoDaMs: 500 }).ok, false);
  assert.equal(controllaFeedback({ ...valido, tipo: "boh" }).ok, false);
  assert.equal(controllaFeedback({ ...valido, messaggio: "  ciao  " }).ok, false);
  assert.equal(controllaFeedback({ ...valido, messaggio: "x".repeat(3001) }).ok, false);
  assert.equal(controllaFeedback(null).ok, false);
});

test("la pagina è solo un percorso del sito", () => {
  assert.equal(paginaDelSito("/cosa-non-va/spesa-alta?x=1#a"), "/cosa-non-va/spesa-alta");
  assert.equal(paginaDelSito("/?reddito=30000#tu"), "/");
  assert.equal(paginaDelSito("https://altro.it/"), null);
  assert.equal(paginaDelSito("//altro.it"), null);
  assert.equal(paginaDelSito("/<script>"), null);
  assert.equal(paginaDelSito(42), null);
});

test("la issue spegne le menzioni e cita il messaggio", () => {
  assert.equal(senzaMenzioni("ciao @sindaco e @org/team, mail a a@b.it"), "ciao @\u200bsindaco e @\u200borg/team, mail a a@\u200bb.it");
  const f = { tipo: "proposta", messaggio: "Aggiungete @qualcuno\n\nseconda riga", pagina: "/rifiuti" };
  const i = issueDaFeedback(f, "https://esempio.it", { quando: new Date("2026-12-18T10:00:00Z") });
  assert.equal(i.title, "[proposta] Aggiungete @\u200bqualcuno");
  assert.match(i.body, /\[\/rifiuti\]\(https:\/\/esempio\.it\/rifiuti\)/);
  assert.match(i.body, /> Aggiungete @\u200bqualcuno\n>\n> seconda riga/);
  assert.match(i.body, /2026-12-18/);
  assert.deepEqual(i.labels, ["feedback", "feedback: proposta"]);
  assert.doesNotMatch(i.body, /@qualcuno/);
});

test("titolo breve per i messaggi lunghi", () => {
  const i = issueDaFeedback({ tipo: "altro", messaggio: "parola ".repeat(30), pagina: null }, "https://esempio.it");
  assert.ok(i.title.length <= 80, i.title);
  assert.match(i.title, /…$/);
  assert.match(i.body, /non indicata/);
});

test("repository e link per aprire la issue a mano", () => {
  assert.equal(repoDaUrl("https://github.com/Utente/repo-sito"), "Utente/repo-sito");
  assert.equal(repoDaUrl("https://github.com/Utente/repo.git"), "Utente/repo");
  assert.equal(repoDaUrl("https://gitlab.com/a/b"), null);
  assert.equal(repoDaUrl(null), null);
  const link = new URL(linkNuovaIssue("Utente/repo", { tipo: "domanda", messaggio: "Come si legge il grafico?", pagina: null }, "https://esempio.it"));
  assert.equal(link.origin + link.pathname, "https://github.com/Utente/repo/issues/new");
  assert.equal(link.searchParams.get("title"), "[domanda] Come si legge il grafico?");
  assert.equal(link.searchParams.get("labels"), "feedback");
});

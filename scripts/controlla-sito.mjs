#!/usr/bin/env node
// Controlla il sito costruito, aperto in un vero browser (Chromium con Playwright):
//   - ogni pagina della sitemap risponde 200, senza errori in console;
//   - ogni link interno porta a una pagina che esiste, e i link a una sezione (#id) trovano la sezione;
//   - nessuna violazione di accessibilità grave o critica (axe-core, regole WCAG 2.1 A e AA);
//   - sul telefono (390 px) nessuna pagina va oltre la larghezza dello schermo e il menu si apre.
// Salva le schermate del telefono in .cache/schermate/ (la CI le allega all'esecuzione).
//
// Uso:  npm run build && npm start   (in un'altra finestra)
//       npm run controlla:sito        (SITO=http://localhost:3000 per un altro indirizzo)
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";

const SITO = (process.env.SITO ?? "http://localhost:3000").replace(/\/$/, "");
const SCHERMATE = ".cache/schermate";
// Gli errori di accessibilità che fermano la CI; gli altri si stampano come avviso.
const GRAVI = new Set(["serious", "critical"]);

const problemi = [];
const avvisi = [];
const problema = (pagina, testo) => problemi.push(`${pagina}: ${testo}`);

/** Pagine dalla sitemap, con l'indirizzo del sito locale al posto del dominio pubblico. */
async function pagineDallaSitemap() {
  const xml = await (await fetch(`${SITO}/sitemap.xml`)).text();
  const pagine = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  if (pagine.length === 0) throw new Error("Sitemap vuota o non raggiungibile");
  // Le schede degli operatori non sono nella sitemap (non indicizzate): se ne controlla una.
  const appalti = await (await fetch(`${SITO}/appalti`)).text();
  const scheda = appalti.match(/href="(\/appalti\/operatori\/[^"#?]+)"/)?.[1];
  if (scheda) pagine.push(scheda);
  return [...new Set(pagine)];
}

const browser = await chromium.launch();
try {
  const pagine = await pagineDallaSitemap();
  const linkInterni = new Map(); // percorso → pagina in cui compare
  const sezioni = []; // { pagina, percorso, id }
  const idPerPagina = new Map();

  // ---------------------------------------------------------------- computer
  const computer = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  for (const pagina of pagine) {
    const errori = [];
    const suErrore = (m) => m.type() === "error" && errori.push(m.text());
    const suEccezione = (e) => errori.push(e.message);
    computer.on("console", suErrore);
    computer.on("pageerror", suEccezione);
    const risposta = await computer.goto(`${SITO}${pagina}`, { waitUntil: "networkidle" });
    if (risposta?.status() !== 200) problema(pagina, `risponde ${risposta?.status()}`);
    computer.off("console", suErrore);
    computer.off("pageerror", suEccezione);
    for (const e of errori) problema(pagina, `errore in console: ${e.split("\n")[0]}`);

    const { link, id } = await computer.evaluate(() => ({
      link: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")),
      id: [...document.querySelectorAll("[id]")].map((e) => e.id),
    }));
    idPerPagina.set(pagina, new Set(id));
    for (const href of link) {
      if (!href || /^(mailto:|tel:|javascript:)/.test(href)) continue;
      const u = new URL(href, `${SITO}${pagina}`);
      if (u.origin !== new URL(SITO).origin) continue;
      if (!linkInterni.has(u.pathname)) linkInterni.set(u.pathname, pagina);
      if (u.hash.length > 1) sezioni.push({ pagina, percorso: u.pathname, id: decodeURIComponent(u.hash.slice(1)) });
    }

    const axe = await new AxeBuilder({ page: computer }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    for (const v of axe.violations) {
      const testo = `accessibilità, ${v.id} (${v.impact}): ${v.help} · ${v.nodes.length} elementi, per esempio ${v.nodes[0]?.target.join(" ")}`;
      if (GRAVI.has(v.impact)) problema(pagina, testo);
      else avvisi.push(`${pagina}: ${testo}`);
    }
  }

  // Link interni verso pagine che non sono nella sitemap (file da scaricare, feed, immagini).
  for (const [percorso, da] of linkInterni) {
    if (pagine.includes(percorso)) continue;
    const r = await fetch(`${SITO}${percorso}`, { method: "HEAD" });
    if (r.status !== 200) problema(da, `il link ${percorso} risponde ${r.status}`);
  }
  for (const s of sezioni) {
    const id = idPerPagina.get(s.percorso);
    if (id && !id.has(s.id)) problema(s.pagina, `il link ${s.percorso}#${s.id} punta a una sezione che non esiste`);
  }

  // ---------------------------------------------------------------- telefono
  mkdirSync(SCHERMATE, { recursive: true });
  const telefono = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
  for (const pagina of pagine) {
    await telefono.goto(`${SITO}${pagina}`, { waitUntil: "networkidle" });
    const { larghezza, schermo } = await telefono.evaluate(() => ({ larghezza: document.documentElement.scrollWidth, schermo: window.innerWidth }));
    if (larghezza > schermo + 1) problema(pagina, `sul telefono la pagina è larga ${larghezza} px su ${schermo}: qualcosa esce dallo schermo`);
    const nome = pagina === "/" ? "inizio" : pagina.slice(1).replace(/\//g, "_");
    await telefono.screenshot({ path: `${SCHERMATE}/telefono-${nome}.png` });
  }
  await telefono.goto(SITO, { waitUntil: "networkidle" });
  await telefono.click(".menu-button");
  if (!(await telefono.isVisible("nav.nav.open a[href='/comune']"))) problema("/", "sul telefono il menu non si apre");

  console.log(`Controllate ${pagine.length} pagine e ${linkInterni.size} link interni su ${SITO}.`);
  for (const a of avvisi) console.log(`  avviso · ${a}`);
} finally {
  await browser.close();
}

if (problemi.length) {
  console.error(`\n${problemi.length} problemi:`);
  for (const p of problemi) console.error(`  ✗ ${p}`);
  process.exit(1);
}
console.log("✓ Nessun problema.");

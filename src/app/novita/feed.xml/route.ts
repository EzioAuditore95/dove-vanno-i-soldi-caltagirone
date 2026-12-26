import registro from "@/data/comune/registro/novita.json";
import registroSito from "@/data/comune/registro/novita-sito.json";
import { CITTA, segnali } from "@/lib/dati";
import { perGiorno } from "@/lib/novita";
import { SITE_URL } from "@/lib/sito";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rfc822 = (giorno: string) => new Date(`${giorno}T06:00:00Z`).toUTCString();

// Feed RSS 2.0 di "Cosa è cambiato" (novità del sito e dei dati), generato al build.
export function GET() {
  const titolo = `Dove vanno i soldi dei ${CITTA.abitanti}: cosa è cambiato`;
  const giornate = perGiorno(registroSito.voci, registro.voci, segnali.map((s) => s.id));
  const items = giornate
    .map((v) => {
      const vedi = (link?: string) => (link ? ` <a href="${SITE_URL}${link}">Vedi</a>` : "");
      const righe = [
        ...v.sito.map((n) => `<li>Sito: ${esc(n.testo)}${vedi(n.link)}</li>`),
        ...v.dati.map((c) => `<li>${esc(c.area)}: ${esc(c.testo)}${vedi(c.link)}</li>`),
      ];
      const descr = `<ul>${righe.join("")}</ul>`;
      return `    <item>
      <title>${esc(`Novità del ${v.data.split("-").reverse().join("/")}: ${righe.length === 1 ? "1 cambiamento" : `${righe.length} cambiamenti`}`)}</title>
      <link>${SITE_URL}/novita#${v.data}</link>
      <guid isPermaLink="false">novita-${v.data}</guid>
      <pubDate>${rfc822(v.data)}</pubDate>
      <description><![CDATA[${descr}]]></description>
    </item>`;
    })
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(titolo)}</title>
    <link>${SITE_URL}/novita</link>
    <atom:link href="${SITE_URL}/novita/feed.xml" rel="self" type="application/rss+xml" />
    <description>Cosa è cambiato nel sito e nei dati ufficiali sui soldi del Comune di ${esc(CITTA.nome)}.</description>
    <language>it</language>
${giornate[0] ? `    <lastBuildDate>${rfc822(giornate[0].data)}</lastBuildDate>\n` : ""}${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}

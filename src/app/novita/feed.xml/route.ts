import registro from "@/data/caltagirone/registro/novita.json";
import { CITTA } from "@/lib/dati";
import { SITE_URL } from "@/lib/sito";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rfc822 = (giorno: string) => new Date(`${giorno}T06:00:00Z`).toUTCString();

// Feed RSS 2.0 del registro "Cosa è cambiato", generato al build.
export function GET() {
  const titolo = `Dove vanno i soldi dei ${CITTA.abitanti}: cosa è cambiato`;
  const items = registro.voci
    .map((v) => {
      const descr = `<ul>${v.cambiamenti.map((c) => `<li>${esc(c.area)}: ${esc(c.testo)} <a href="${SITE_URL}${c.link}">Vedi</a></li>`).join("")}</ul>`;
      return `    <item>
      <title>${esc(`Dati aggiornati il ${v.data.split("-").reverse().join("/")}: ${v.cambiamenti.length} cambiamenti`)}</title>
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
    <description>Ogni settimana, cosa è cambiato nei dati ufficiali sui soldi del Comune di ${esc(CITTA.nome)}.</description>
    <language>it</language>
${registro.voci[0] ? `    <lastBuildDate>${rfc822(registro.voci[0].data)}</lastBuildDate>\n` : ""}${items}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}

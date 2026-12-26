import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import { Statistiche } from "@/components/statistiche";
import { LogoGitHub } from "@/components/logo-github";
import { Marchio } from "@/components/marchio";
import { LinkFeedback } from "@/components/link-feedback";
import { Nav } from "@/components/nav";
import { TornaSu } from "@/components/torna-su";
import { REPOSITORY, SITE_URL } from "@/lib/sito";
import "./globals.css";
import { CITTA, NOME_SITO } from "@/lib/comune";

// Barlow Condensed per titoli e numeri grandi, Barlow per il testo: leggibili e
// con un carattere un po' "da stadio", diversi dal sito nazionale.
const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const barlowCondensed = Barlow_Condensed({ variable: "--font-barlow-condensed", subsets: ["latin"], weight: ["600", "700", "800"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "600"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { types: { "application/rss+xml": "/novita/feed.xml" } },
  openGraph: { locale: "it_IT", siteName: NOME_SITO, type: "website" },
  title: {
    default: NOME_SITO,
    template: `%s · ${NOME_SITO}`,
  },
  description:
    `Quanto versi, come spende il Comune e quali altri soldi pubblici arrivano a ${CITTA.nome}: dati ufficiali, ogni numero con fonte e data.`,
};

export const viewport: Viewport = {
  themeColor: "#a30b08",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`${barlow.variable} ${barlowCondensed.variable} ${plexMono.variable}`}>
      <body>
        <a className="skip" href="#contenuto">
          Vai al contenuto
        </a>
        <p className="avviso-non-ufficiale">
          <strong>Sito non ufficiale</strong>
          <span className="avviso-lungo">: non è il sito del Comune di {CITTA.nome}. Progetto civico indipendente su dati pubblici.</span>
          <span className="avviso-corto">, non del Comune ·</span> <Link href="/fonti">Fonti e metodo</Link>
        </p>
        <header className="site-header">
          <div className="wrap">
            <Link className="brand" href="/">
              <Marchio className="brand-mark" />
              <span className="brand-text">
                <strong>Dove vanno i soldi</strong>
                <span className="brand-sub">{CITTA.deiAbitanti}</span>
              </span>
              <span className="sr-only">: pagina iniziale</span>
            </Link>
            <Nav />
          </div>
        </header>
        <main id="contenuto" tabIndex={-1}>
          {children}
        </main>
        <TornaSu />
        <footer className="site-footer">
          <div className="wrap">
            <div className="footer-testa">
              <p className="footer-brand">{NOME_SITO}</p>
              {REPOSITORY && (
                <a className="footer-github" href={REPOSITORY} title="Codice del sito su GitHub">
                  <LogoGitHub />
                  <span className="sr-only">Codice del sito su GitHub</span>
                </a>
              )}
            </div>
            <p>
              Progetto civico indipendente, non è il sito del Comune di {CITTA.nome}. Accanto a ogni numero trovi fonte, periodo e limiti. Un dato insolito ti dice dove
              guardare; per accertare sprechi o illeciti servono gli atti.
            </p>
            <p>
              Versione cittadina di{" "}
              <a href="https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi">DoveVannoINostriSoldi</a>, che ci fornisce
              le copie verificate di molti dati ufficiali. Il codice è libero, con licenza{" "}
              <a href="https://www.gnu.org/licenses/agpl-3.0.html">GNU AGPL v3</a>; per i dati valgono le licenze
              dei singoli enti. <Link href="/fonti">Fonti e metodo</Link> · <Link href="/domande">Domande frequenti</Link> · <Link href="/dati">Scarica i dati</Link> · <Link href="/novita">Cosa è cambiato</Link>.
            </p>
            <p className="footer-feedback">
              Hai trovato un dato che non torna o hai un&apos;idea per il sito? <LinkFeedback />: non serve registrarsi.
            </p>
          </div>
        </footer>
        {/* Statistiche di visita senza cookie: solo nelle build di Vercel, dove lo script esiste (/_vercel/insights). */}
        {process.env.VERCEL === "1" && <Statistiche />}
      </body>
    </html>
  );
}

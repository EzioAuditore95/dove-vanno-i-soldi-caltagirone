import { ImageResponse } from "next/og";
import { scontrino } from "@/lib/dati";
import { euro } from "@/lib/format";
import { CITTA, NOME_SITO } from "@/lib/comune";

export const alt = NOME_SITO;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Anteprima del sito quando si condivide la pagina iniziale.
export default function Image() {
  const s = scontrino();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#a30b08", padding: 64, color: "#ffffff" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <svg width="88" height="88" viewBox="0 0 32 32" style={{ marginRight: 28 }}>
            <rect width="32" height="32" rx="9" fill="#ffffff" />
            <g fill="#a30b08">
              <circle cx="16" cy="9.8" r="5.2" />
              <circle cx="16" cy="22.2" r="5.2" />
              <circle cx="9.8" cy="16" r="5.2" />
              <circle cx="22.2" cy="16" r="5.2" />
            </g>
            <circle cx="16" cy="16" r="3.3" fill="#ffffff" />
            <g fill="#a30b08" opacity=".55">
              <circle cx="6" cy="6" r="1.7" />
              <circle cx="26" cy="6" r="1.7" />
              <circle cx="6" cy="26" r="1.7" />
              <circle cx="26" cy="26" r="1.7" />
            </g>
          </svg>
          <div style={{ display: "flex", fontSize: 26, color: "#ffc4bf", fontWeight: 700, letterSpacing: 2 }}>SITO NON UFFICIALE · DATI PUBBLICI DI {CITTA.nome.toUpperCase()}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>Dove vanno i soldi che versi?</div>
          <div style={{ display: "flex", fontSize: 34, color: "#f6e1e0", marginTop: 24 }}>
            {`Il Comune spende ${euro(s.totale)} per ogni ${CITTA.abitante}. Ecco come, voce per voce.`}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#ffc4bf", fontWeight: 700 }}>Calcolatore · Spesa del Comune · PNRR · Appalti · Cosa non va</div>
      </div>
    ),
    { ...size },
  );
}

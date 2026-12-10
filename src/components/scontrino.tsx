import { CITTA, type VoceScontrino } from "@/lib/dati";
import { euro, percentualeConSegno } from "@/lib/format";

/** I pagamenti del Comune per abitante, voce per voce, come uno scontrino. */
export function Scontrino({ anno, totale, voci }: { anno: number; totale: number; voci: VoceScontrino[] }) {
  return (
    <div className="receipt" role="group" aria-label={`Pagamenti del Comune per abitante nel ${anno}`}>
      <div className="receipt-head">
        <strong>COMUNE DI {CITTA.nome.toUpperCase()}</strong>
        <span>Pagato per ogni abitante · anno {anno}</span>
      </div>
      {voci.map((v) => (
        <div className="receipt-row" key={v.id}>
          <span className="what">
            {v.voce}
            <small>
              Comuni simili {euro(v.medianaConfronto)}
              <span className={`tag${v.scartoPercentuale > 0 ? " up" : ""}`} title="Differenza rispetto alla mediana dei Comuni di confronto">
                {percentualeConSegno(v.scartoPercentuale)}
              </span>
            </small>
          </span>
          <span className="amount">{euro(v.perAbitante)}</span>
        </div>
      ))}
      <div className="receipt-total">
        <span>TOTALE</span>
        <span className="num">{euro(totale)}</span>
      </div>
    </div>
  );
}

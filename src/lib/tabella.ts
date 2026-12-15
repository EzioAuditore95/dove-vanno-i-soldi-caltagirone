// Tabelle lunghe con ricerca, filtri e ordinamento (PNRR, fondi europei, appalti).
// Le pagine preparano righe già formattate; qui c'è solo la logica, senza React,
// così i test la eseguono con Node.

/** Una cella: testo da mostrare, valore per ordinare (importi, date come AAAAMMGG), link e nota sotto. */
export type Cella = { t: string; v?: number; href?: string; nota?: string; tag?: string; /** Link in fondo alla nota. */ extra?: { t: string; href: string } };

export type Riga = {
  id: string;
  /** Riga evidenziata (progetto del Comune). */
  me?: boolean;
  celle: Cella[];
  /** Valore della riga per ogni filtro (chiave del filtro → opzione). */
  filtri: Record<string, string>;
  /** Importo da sommare nel riepilogo, in euro (assente: la riga non entra nella somma). */
  importo?: number;
};

export type Ordine = { col: number; dir: 1 | -1 };
export type StatoTabella = { q: string; filtri: Record<string, string>; ordine: Ordine | null };

/** Minuscole, senza accenti né apostrofi: "Città" e "citta" si trovano a vicenda. */
export function normalizza(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Testo in cui cercare: tutte le celle e le note della riga. */
export function testoRiga(r: Riga): string {
  return normalizza(r.celle.map((c) => `${c.t} ${c.nota ?? ""} ${c.tag ?? ""}`).join(" "));
}

/** Righe che contengono tutte le parole cercate e rispettano i filtri scelti ("" = tutti), nell'ordine chiesto. */
export function filtraRighe(righe: Riga[], stato: StatoTabella, testi: string[] = righe.map(testoRiga)): Riga[] {
  const parole = normalizza(stato.q).split(" ").filter(Boolean);
  const scelti = Object.entries(stato.filtri).filter(([, v]) => v);
  const out = righe.filter((r, i) => parole.every((p) => testi[i].includes(p)) && scelti.every(([k, v]) => r.filtri[k] === v));
  if (!stato.ordine) return out;
  const { col, dir } = stato.ordine;
  return [...out].sort((a, b) => {
    const x = a.celle[col];
    const y = b.celle[col];
    // Senza valore (data mancante, importo non disponibile) in fondo, in tutti e due i versi.
    if (x?.v !== undefined || y?.v !== undefined) {
      if (x?.v === undefined) return 1;
      if (y?.v === undefined) return -1;
      return (x.v - y.v) * dir;
    }
    return (x?.t ?? "").localeCompare(y?.t ?? "", "it") * dir;
  });
}

/** Opzioni di un filtro, dalla più frequente; a parità in ordine alfabetico. */
export function opzioniFiltro(righe: Riga[], chiave: string): { valore: string; n: number }[] {
  const conta = new Map<string, number>();
  for (const r of righe) {
    const v = r.filtri[chiave];
    if (v) conta.set(v, (conta.get(v) ?? 0) + 1);
  }
  return [...conta].map(([valore, n]) => ({ valore, n })).sort((a, b) => b.n - a.n || a.valore.localeCompare(b.valore, "it"));
}

/** Data AAAA-MM-GG come numero AAAAMMGG, per ordinare; undefined se manca. */
export function dataOrdinabile(d: string | null | undefined): number | undefined {
  const m = d ? /^(\d{4})-(\d{2})-(\d{2})/.exec(d) : null;
  return m ? Number(`${m[1]}${m[2]}${m[3]}`) : undefined;
}

// Stato nell'indirizzo della pagina (?q=…&stato=…&ord=2-desc), così una ricerca si può condividere.
export function statoDaIndirizzo(search: string, chiavi: string[]): Partial<StatoTabella> {
  const p = new URLSearchParams(search);
  const out: Partial<StatoTabella> = {};
  if (p.get("q")) out.q = p.get("q")!;
  const filtri: Record<string, string> = {};
  for (const k of chiavi) if (p.get(k)) filtri[k] = p.get(k)!;
  if (Object.keys(filtri).length) out.filtri = filtri;
  const m = /^(\d+)-(asc|desc)$/.exec(p.get("ord") ?? "");
  if (m) out.ordine = { col: Number(m[1]), dir: m[2] === "asc" ? 1 : -1 };
  return out;
}

export function indirizzoDaStato(stato: StatoTabella, predefinito: Ordine | null): string {
  const p = new URLSearchParams();
  if (stato.q.trim()) p.set("q", stato.q.trim());
  for (const [k, v] of Object.entries(stato.filtri)) if (v) p.set(k, v);
  const o = stato.ordine;
  if (o && (o.col !== predefinito?.col || o.dir !== predefinito?.dir)) p.set("ord", `${o.col}-${o.dir === 1 ? "asc" : "desc"}`);
  const s = p.toString();
  return s ? `?${s}` : "";
}

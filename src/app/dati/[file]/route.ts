import { TUTTI_I_DATASET } from "@/lib/dati";
import { toCsv } from "@/lib/csv";
import { tabellaDataset } from "@/lib/tabelle";

// Un file per dataset: /dati/<id>.json sempre, /dati/<id>.csv se il dataset ha una tabella.
// Tutto generato al build: sono file statici.
export function generateStaticParams() {
  return TUTTI_I_DATASET.flatMap((d) => [{ file: `${d.id}.json` }, ...(tabellaDataset(d) ? [{ file: `${d.id}.csv` }] : [])]);
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const m = /^([a-z0-9-]+)\.(json|csv)$/.exec(file);
  const dataset = m && TUTTI_I_DATASET.find((d) => d.id === m[1]);
  if (!m || !dataset) return new Response("Non trovato", { status: 404 });

  if (m[2] === "json") {
    return new Response(JSON.stringify(dataset, null, 2), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${file}"` },
    });
  }
  const tabella = tabellaDataset(dataset);
  if (!tabella) return new Response("Non trovato", { status: 404 });
  return new Response(toCsv(tabella), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file}"` },
  });
}

import { righeFondiEuropei } from "@/lib/righe-fondi";

// Tutte le righe della tabella dei progetti, generate al build: la pagina mostra
// le prime e la tabella scarica queste per cercare e filtrare tra tutti i progetti.
export function GET() {
  return Response.json(righeFondiEuropei());
}

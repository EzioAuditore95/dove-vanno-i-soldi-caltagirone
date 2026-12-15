import { indiceRicerca } from "@/lib/indice-ricerca";

// L'indice della ricerca, generato al build: la pagina /cerca lo scarica all'apertura.
export function GET() {
  return Response.json(indiceRicerca());
}

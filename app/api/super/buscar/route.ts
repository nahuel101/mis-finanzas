import type { NextRequest } from "next/server";
import { obtenerHogar } from "@/lib/compartido/datos";
import { buscarProductos } from "@/lib/super/buscar";
import { obtenerSupers } from "@/lib/super/datos";
import { esSuper } from "@/lib/super/tipos";

export const maxDuration = 30;

export async function GET(request: NextRequest) {
  if (!(await obtenerHogar())) {
    return Response.json({ error: "Sin sesión" }, { status: 401 });
  }
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  const s = request.nextUrl.searchParams.get("super") ?? "";
  if (q.length < 3) return Response.json({ resultados: [], sinRespuesta: [] });
  return Response.json(
    esSuper(s) ? await buscarProductos(q, [s], s) : await buscarProductos(q, await obtenerSupers())
  );
}

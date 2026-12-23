import "server-only";
import { esCodigoInterno, esEan } from "./codigos";
import { buscarCodigos, buscarTexto } from "./fuentes";
import { contenidoDe } from "./medida";
import type { Encontrado, Precio, SuperId } from "./tipos";

/** Sin acentos, espacios ni puntos: "1kg" y "1 Kg." quedan iguales. */
const compactar = (t: string) =>
  t.normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

/**
 * Busca en esos súper y junta los resultados por código de
 * barras. Primero van los que coinciden con más palabras y, entre esos, los que
 * se consiguen en más lugares.
 */
export async function buscarProductos(
  texto: string,
  supers: SuperId[],
  /** Con uno solo elegido a mano, los códigos van sin el prefijo de la cadena. */
  soloEn?: SuperId
): Promise<{ resultados: Encontrado[]; sinRespuesta: SuperId[] }> {
  const res = await Promise.allSettled(
    supers.map(
      async (s): Promise<Precio[]> =>
        esEan(texto)
          ? [...(await buscarCodigos(s, [texto])).values()]
          : buscarTexto(s, texto)
    )
  );

  const mapa = new Map<string, Encontrado & { puesto: number }>();
  const sinRespuesta: SuperId[] = [];
  res.forEach((r, n) => {
    const s = supers[n];
    if (r.status === "rejected") {
      console.error(`Búsqueda en ${s}:`, r.reason);
      sinRespuesta.push(s);
      return;
    }
    r.value.forEach((p, puesto) => {
      // Un código interno solo significa algo dentro de su cadena.
      const codigo =
        esCodigoInterno(p.codigo) && !soloEn ? `${s}:${p.codigo}` : p.codigo;
      const previo = mapa.get(codigo);
      if (previo) {
        if (!previo.ofertas.some((o) => o.super === s)) {
          previo.ofertas.push({ super: s, precio: p.precio, oferta: p.oferta?.texto ?? null });
          previo.puesto = Math.min(previo.puesto, puesto);
        }
        previo.imagen ??= p.imagen;
        previo.contenido ??= contenidoDe(p);
      } else {
        mapa.set(codigo, {
          codigo,
          nombre: p.nombre,
          marca: p.marca,
          imagen: p.imagen,
          unidad: p.unidad,
          contenido: contenidoDe(p),
          ofertas: [{ super: s, precio: p.precio, oferta: p.oferta?.texto ?? null }],
          puesto,
        });
      }
    });
  });
  const palabras = texto.split(/\s+/).map(compactar).filter(Boolean);
  const coincide = (e: Encontrado) => {
    const nombre = compactar(`${e.nombre} ${e.marca ?? ""}`);
    return palabras.filter((p) => nombre.includes(p)).length;
  };
  const resultados = [...mapa.values()]
    .map((e) => ({ ...e, aciertos: coincide(e) }))
    .sort(
      (a, b) =>
        b.aciertos - a.aciertos ||
        b.ofertas.length - a.ofertas.length ||
        a.puesto - b.puesto
    )
    .slice(0, 40)
    .map((e): Encontrado => ({
      codigo: e.codigo,
      nombre: e.nombre,
      marca: e.marca,
      imagen: e.imagen,
      unidad: e.unidad,
      contenido: e.contenido,
      ofertas: e.ofertas.sort((a, b) => a.precio - b.precio),
    }));
  return { resultados, sinRespuesta };
}

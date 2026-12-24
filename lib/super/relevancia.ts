import { esTipo, singular, sinTildes } from "./frescos";
import type { Contenido, Encontrado } from "./tipos";

/** Convierten al producto en otro: "leche condensada" no es lo que se busca con "leche". */
const DERIVADOS = new Set(
  (
    "chocolatada chocolotada condensada polvo coco almendra soja avena cacao chocolate saborizada saborizado " +
    "proteina protein rallado dulce chip deshidratada bebible corporal capilar micelar oxigenada destilada " +
    "colonia impalpable bebe mascota perro gato relleno rellena rebozado rebozada bocadito medallon " +
    "nugget formita patita empanada caldo pascua protector protectora solar locion"
  ).split(" ")
);
const VACIAS = new Set("de del la el los las al a en y e o para con x por sin".split(" "));

const palabrasDe = (t: string) =>
  sinTildes(t)
    .split(/[^a-z0-9ñ]+/)
    .filter((p) => p.length > 1 && !VACIAS.has(p))
    .map(singular);

/**
 * Qué tan directo es un resultado, de 0 (lo que se pidió) a 3 (lo nombra al
 * pasar). "Leche entera" va antes que "leche chocolatada", y esta antes que
 * "chocolate con leche".
 */
export function lejania(buscado: string, p: Pick<Encontrado, "codigo" | "nombre" | "marca">) {
  const pedidas = palabrasDe(buscado);
  if (pedidas.length === 0) return 0;
  const nombre = palabrasDe(p.nombre);
  const marca = palabrasDe(p.marca ?? "");
  // Quien busca una marca ("coca") quiere todo lo de esa marca.
  const esDirecto =
    pedidas.includes(nombre[0]) || pedidas.some((q) => q.length > 3 && marca.includes(q));
  if (!esDirecto) return 3;
  if (nombre.some((n) => DERIVADOS.has(n) && !pedidas.includes(n))) return 2;
  return esTipo(p.codigo) ? 0 : 1;
}

const diferencia = (a: Contenido | null, b: Contenido | null) =>
  a && b && a.medida === b.medida ? Math.abs(Math.log(a.cantidad / b.cantidad)) : null;

/** Más de un 30% más grande o más chico: comparar su precio tal cual engaña. */
export const otroTamano = (a: Contenido | null, b: Contenido | null) =>
  (diferencia(a, b) ?? 0) > Math.log(1.3);

/**
 * Para reemplazar un producto: primero los de tamaño parecido, después los que
 * comparten más palabras y, a igualdad, el tamaño más cercano.
 */
export function ordenarParecidos(nombre: string, tamano: Contenido | null, lista: Encontrado[]) {
  const pedidas = new Set(palabrasDe(nombre).filter((p) => !/\d/.test(p)));
  return lista
    .map((e) => ({
      e,
      otro: Number(otroTamano(tamano, e.contenido)),
      comunes: new Set(palabrasDe(`${e.nombre} ${e.marca ?? ""}`).filter((p) => pedidas.has(p))).size,
      lejos: diferencia(tamano, e.contenido) ?? 99,
    }))
    .sort((a, b) => a.otro - b.otro || b.comunes - a.comunes || a.lejos - b.lejos)
    .map((x) => x.e);
}

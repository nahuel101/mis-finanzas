import type { Contenido, Precio } from "./tipos";

const NUMERO = String.raw`\d+(?:[.,]\d+)?`;
const UNIDAD = String.raw`kilogramos?|kilos?|kgs?|k|grms?|gramos?|grs?|g|litros?|ltrs?|lts?|l|ml|cm3|cc|cl`;
const FACTORES: [RegExp, Contenido["medida"], number][] = [
  [/^k/, "kg", 1],
  [/^g/, "kg", 0.001],
  [/^l/, "l", 1],
  [/^cl$/, "l", 0.01],
  [/^(ml|cc|cm3)$/, "l", 0.001],
];
const TAMANO = new RegExp(`(?<![\\d.,])(${NUMERO})[ -]?(${UNIDAD})(?![a-z0-9ñáéíóú%])`, "g");
const METROS = /(?<![\d.,])(\d{1,3}) ?(?:mts?|m|metros)(?![a-z0-9])/;
/** "x 6", "6 un", "4 rollos"… pero no "x 500 g" ni "x 1,5 l". */
const CANTIDAD = new RegExp(
  `(?<![\\d.,])(\\d{1,3}) ?(?:u|un|uni|unid|unidades|uds?|rollos|saquitos|sobres|c[aá]psulas)(?![a-zñáéíóú])` +
    `|(?<![a-z])x ?(\\d{1,3})(?![\\d.,])(?! ?(?:${UNIDAD}|mts?|m|metros|m2|cm|mm|pa[nñ]os|w)(?![a-z]))`
);

const numero = (t: string) => Number(t.replace(",", "."));
const redondear = (n: number) => Math.round(n * 1e5) / 1e5;

/** Un tamaño en kilos o litros. Null si la unidad no sirve o el dato es absurdo. */
export function crearContenido(cantidad: number, unidad: string): Contenido | null {
  const u = unidad.trim().toLowerCase().replace(/\.$/, "");
  const f = new RegExp(`^(?:${UNIDAD})$`).test(u) && FACTORES.find(([re]) => re.test(u));
  if (!f) return null;
  const c = redondear(cantidad * f[2]);
  return c >= 0.003 && c <= 50 ? { cantidad: c, medida: f[1] } : null;
}

/**
 * Contenido de un envase según su nombre: "Fideos 500 g", "Lata 6 x 354 ml".
 * Si el nombre no lo aclara ("x3 80 g": ¿cada uno o en total?) vale lo que
 * informa el súper, y si tampoco está, la cantidad de unidades.
 */
export function leerContenido(
  nombre: string,
  delSuper: Contenido | null = null
): Contenido | null {
  const t = nombre.toLowerCase().replace(/\s+/g, " ");
  const vistos = [...t.matchAll(TAMANO)].flatMap((m) => {
    const c = crearContenido(numero(m[1]), m[2]);
    return c ? [{ c, desde: m.index, hasta: m.index + m[0].length }] : [];
  });
  const unidades = t.match(CANTIDAD);
  const cuantas = Number(unidades?.[1] ?? unidades?.[2] ?? 1);

  if (new Set(vistos.map((v) => `${v.c.cantidad}${v.c.medida}`)).size === 1) {
    const { c, desde, hasta } = vistos[0];
    const veces =
      t.slice(0, desde).match(/(?<![\d.,])(\d{1,2}) ?(?:u|un|uni|unidades)?\.? ?x ?$/)?.[1] ??
      t.slice(hasta).match(/^\.? ?x ?(\d{1,2})(?![\d.,])/)?.[1];
    if (veces) return { ...c, cantidad: redondear(c.cantidad * Number(veces)) };
    if (cuantas <= 1) {
      // Si se contradicen por mucho ("15 l" por 1,5), uno está mal: no se usa.
      const razon = delSuper?.medida === c.medida ? delSuper.cantidad / c.cantidad : 1;
      return razon >= 5 || razon <= 0.2 ? null : c;
    }
  }
  if (delSuper) return delSuper;
  const metros = /higi[eé]nico/.test(t) ? Number(t.match(METROS)?.[1] ?? 0) : 0;
  if (metros > 0) {
    const rollos = cuantas > 1 ? cuantas : Number(t.match(/(\d{1,2}) ?x ?\d{1,3} ?m/)?.[1] ?? 0);
    if (rollos > 0) return { cantidad: metros * rollos, medida: "m" };
  }
  return cuantas > 1 ? { cantidad: cuantas, medida: "un" } : null;
}

/** Lo que se vende por kilo ya tiene el precio por kilo. */
export const contenidoDe = (p: Precio): Contenido | null =>
  p.unidad === "kg" ? null : leerContenido(p.nombre, p.contenido);

const NOMBRES: Record<Contenido["medida"], { largo: string; corto: string }> = {
  kg: { largo: "el kilo", corto: "/kg" },
  l: { largo: "el litro", corto: "/L" },
  m: { largo: "el metro", corto: "/m" },
  un: { largo: "la unidad", corto: "/un" },
};

/** Precio por kilo, litro, metro o unidad, como en la etiqueta de góndola. */
export function porMedida(precio: number, c: Contenido | null) {
  if (!c) return null;
  return { precio: precio / c.cantidad, ...NOMBRES[c.medida] };
}

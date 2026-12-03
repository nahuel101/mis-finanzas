import { cache } from "react";
import { auth } from "@/auth";
import { sql } from "@/lib/db";
import { mesDe, sumarMeses } from "./calculos";
import { hoyArgentina } from "./fechas";
import type {
  CategoriaCompartida,
  Hogar,
  Movimiento,
  Pendiente,
  Persona,
  Recurrente,
} from "./tipos";

const COLORES = ["#1D9E75", "#7F77DD"];

/**
 * Las dos personas que comparten los gastos. Devuelve null si la
 * sesión no corresponde a una de ellas: como los datos son comunes,
 * no alcanza con tener una sesión firmada.
 */
export const obtenerHogar = cache(async (): Promise<Hogar | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const filas = (await sql`
    select id, email, nombre from users order by created_at, id limit 2
  `) as { id: string; email: string; nombre: string | null }[];

  const miembros: Persona[] = filas.map((f, i) => ({
    id: f.id,
    email: f.email,
    nombre: f.nombre?.trim() || f.email.split("@")[0],
    color: COLORES[i],
  }));
  const yo = miembros.find((m) => m.id === session.user.id);
  if (!yo) return null;

  return { yo, otro: miembros.find((m) => m.id !== yo.id) ?? null, miembros };
});

export const obtenerCategoriasCompartidas = cache(
  async (): Promise<CategoriaCompartida[]> => {
    if (!(await obtenerHogar())) return [];
    return (await sql`
      select id, nombre, icono, orden, es_gasto
      from categorias_compartidas
      order by orden, nombre
    `) as CategoriaCompartida[];
  }
);

export const obtenerMovimientos = cache(async (): Promise<Movimiento[]> => {
  if (!(await obtenerHogar())) return [];
  return (await sql`
    select id, tipo, fecha::text as fecha, descripcion, categoria_id,
           monto::float8 as monto, moneda, pagado_por,
           parte_otro::float8 as parte_otro,
           cotizacion::float8 as cotizacion
    from movimientos
    order by fecha desc, created_at desc
  `) as Movimiento[];
});

export const obtenerRecurrentes = cache(async (): Promise<Recurrente[]> => {
  if (!(await obtenerHogar())) return [];
  return (await sql`
    select id, descripcion, categoria_id, monto::float8 as monto, moneda,
           dia, desde::text as desde, activo
    from recurrentes
    order by descripcion
  `) as Recurrente[];
});

/** Meses (hasta el actual) en los que un recurrente todavía no se registró. */
export async function obtenerPendientes(): Promise<Pendiente[]> {
  const recurrentes = (await obtenerRecurrentes()).filter((r) => r.activo);
  if (recurrentes.length === 0) return [];

  const hechos = (await sql`
    select recurrente_id, periodo::text as periodo
    from movimientos where recurrente_id is not null
  `) as { recurrente_id: string; periodo: string }[];
  const registrados = new Set(
    hechos.map((h) => `${h.recurrente_id}|${mesDe(h.periodo)}`)
  );

  const actual = mesDe(hoyArgentina());
  const pendientes: Pendiente[] = [];
  for (const r of recurrentes) {
    for (let mes = mesDe(r.desde); mes <= actual; mes = sumarMeses(mes, 1)) {
      if (!registrados.has(`${r.id}|${mes}`)) {
        pendientes.push({ recurrente: r, periodo: `${mes}-01` });
      }
    }
  }
  return pendientes;
}

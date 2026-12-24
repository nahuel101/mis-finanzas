import "server-only";
import { cache } from "react";
import { sql } from "@/lib/db";
import { obtenerHogar } from "@/lib/compartido/datos";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { buscarTipo, mediana } from "./buscar";
import { esTipo, porKilo, precioPorKilo } from "./frescos";
import { buscarCodigos } from "./fuentes";
import { promosOficiales } from "./promos";
import { SUPERS } from "./tipos";
import type {
  ItemCarrito,
  MedioId,
  Precio,
  Precios,
  Producto,
  Promo,
  SuperId,
  Ticket,
} from "./tipos";

const VIGENCIA_MS = 6 * 3600 * 1000;

export const obtenerCarrito = cache(async (): Promise<ItemCarrito[]> => {
  if (!(await obtenerHogar())) return [];
  return (await sql`
    select p.id, p.ean, p.nombre, p.marca, p.imagen,
           c.cantidad::float8 as cantidad,
           p.ean like 'tipo:%' or exists (
             select 1 from super_precios x
             where x.dato->>'unidad' = 'kg' and (x.codigo = p.ean or (x.super, x.codigo) in (
               select e.super, e.codigo from super_equivalencias e where e.producto_id = p.id
             ))
           ) as "porKilo"
    from super_carrito c join super_productos p on p.id = c.producto_id
    order by c.created_at, p.nombre
  `) as ItemCarrito[];
});

export async function obtenerMedios(): Promise<MedioId[]> {
  const hogar = await obtenerHogar();
  if (!hogar) return [];
  const filas = (await sql`
    select medio from super_medios where user_id = ${hogar.yo.id}
  `) as { medio: MedioId }[];
  return filas.map((f) => f.medio);
}

/** Los súper que comparo: todos menos los que saqué. */
export const obtenerSupers = cache(async (): Promise<SuperId[]> => {
  const todos = SUPERS.map((s) => s.id);
  const hogar = await obtenerHogar();
  if (!hogar) return todos;
  const filas = (await sql`
    select super from super_excluidos where user_id = ${hogar.yo.id}
  `) as { super: SuperId }[];
  const elegidos = todos.filter((s) => !filas.some((f) => f.super === s));
  return elegidos.length > 0 ? elegidos : todos;
});

/** Cuánto usé este mes del tope de cada promo. */
export async function obtenerUsados(): Promise<Record<string, number>> {
  const hogar = await obtenerHogar();
  if (!hogar) return {};
  const filas = (await sql`
    select promo, monto::float8 as monto from super_topes_usados
    where user_id = ${hogar.yo.id} and mes = ${hoyArgentina().slice(0, 7)}
  `) as { promo: string; monto: number }[];
  return Object.fromEntries(filas.map((f) => [f.promo, f.monto]));
}

export async function obtenerPromos() {
  if (!(await obtenerHogar())) return { promos: [], avisos: [], santanderLeidas: null };
  const hoy = hoyArgentina();
  const supers = await obtenerSupers();
  const [oficiales, propias] = await Promise.all([
    promosOficiales(hoy, supers),
    sql`
      select id, super, nombre, medio, porcentaje::float8 as porcentaje, dias,
             desde::text as desde, hasta::text as hasta, tope::float8 as tope,
             tope_mensual, minimo::float8 as minimo
      from super_promos where hasta >= ${hoy} order by created_at
    ` as unknown as Promise<
      {
        id: string;
        super: SuperId;
        nombre: string;
        medio: MedioId;
        porcentaje: number;
        dias: number[];
        desde: string;
        hasta: string;
        tope: number | null;
        tope_mensual: boolean;
        minimo: number;
      }[]
    >,
  ]);
  const manuales: Promo[] = propias.map((p) => ({
    clave: `manual-${p.id}`,
    super: p.super,
    nombre: p.nombre,
    medios: [p.medio],
    porcentaje: p.porcentaje,
    dias: p.dias,
    desde: p.desde,
    hasta: p.hasta,
    tope: p.tope,
    topeMensual: p.tope_mensual,
    minimo: p.minimo,
    canal: "ambos",
    excluyeOfertas: p.super === "coto",
    condicion: null,
    origen: "manual",
  }));
  return {
    promos: [...oficiales.promos, ...manuales].filter(
      (p) => supers.includes(p.super) && (!p.hasta || p.hasta >= hoy)
    ),
    avisos: oficiales.avisos,
    santanderLeidas: oficiales.santanderLeidas,
  };
}

/** Un código interno (fiambre, verdura) se guarda como "jumbo:2593…". */
const esInterno = (ean: string) => ean.includes(":");

/** Precios en los súper elegidos; a los demás no se les consulta. */
export async function obtenerPrecios(productos: Producto[]): Promise<{
  precios: Precios;
  /** Súper que no respondieron: puede haber precios viejos o ninguno. */
  sinRespuesta: SuperId[];
  consultado: string | null;
}> {
  if (!(await obtenerHogar()) || productos.length === 0) {
    return { precios: {}, sinRespuesta: [], consultado: null };
  }
  const supers = await obtenerSupers();
  const ids = productos.map((p) => p.id);
  const equivalencias = (await sql`
    select producto_id, super, codigo from super_equivalencias
    where producto_id = any(${ids}::uuid[])
  `) as { producto_id: string; super: SuperId; codigo: string }[];
  const equivalente = new Map(
    equivalencias.map((e) => [`${e.super}|${e.producto_id}`, e.codigo])
  );
  // Un tipo ("lomo") sin producto conocido en ese súper se busca por nombre, y
  // lo encontrado se guarda con el código del tipo.
  const codigoDe = (s: SuperId, p: Producto) =>
    equivalente.get(`${s}|${p.id}`) ??
    (esInterno(p.ean) && !esTipo(p.ean) ? null : p.ean);

  const codigos = [
    ...new Set(
      supers.flatMap((s) => productos.flatMap((p) => codigoDe(s, p) ?? []))
    ),
  ];
  const guardados = (await sql`
    select super, codigo, dato, consultado_en from super_precios
    where codigo = any(${codigos}::text[]) and super = any(${supers}::text[])
  `) as {
    super: SuperId;
    codigo: string;
    dato: Precio | null;
    consultado_en: string;
  }[];
  const conocidos = new Map(
    guardados.map((g) => [
      `${g.super}|${g.codigo}`,
      { dato: g.dato, en: new Date(g.consultado_en).getTime() },
    ])
  );

  const ahora = Date.now();
  const sinRespuesta: SuperId[] = [];
  const nuevos: { super: SuperId; codigo: string; dato: Precio | null }[] = [];
  const vencido = (s: SuperId, c: string) => {
    const previo = conocidos.get(`${s}|${c}`);
    return !previo || ahora - previo.en > VIGENCIA_MS;
  };
  await Promise.all(
    supers.map(async (s) => {
      const vencidos = [
        ...new Set(productos.flatMap((p) => codigoDe(s, p) ?? [])),
      ].filter((c) => !esTipo(c) && vencido(s, c));
      if (vencidos.length === 0) return;
      try {
        const encontrados = await buscarCodigos(s, vencidos);
        for (const codigo of vencidos) {
          const dato = encontrados.get(codigo) ?? null;
          nuevos.push({ super: s, codigo, dato });
          conocidos.set(`${s}|${codigo}`, { dato, en: ahora });
        }
      } catch (e) {
        console.error(`Precios de ${s}:`, e);
        sinRespuesta.push(s);
      }
    })
  );
  // Después de los códigos, para tener con qué comparar el precio encontrado.
  await Promise.all(
    supers.map(async (s) => {
      if (sinRespuesta.includes(s)) return;
      const faltan = productos.filter((p) => {
        const c = codigoDe(s, p);
        return c !== null && esTipo(c) && vencido(s, c);
      });
      const res = await Promise.allSettled(
        faltan.map(async (p) => {
          const otros = supers.flatMap((o) => {
            const codigo = codigoDe(o, p);
            const dato = codigo && !esTipo(codigo) ? conocidos.get(`${o}|${codigo}`)?.dato : null;
            return (dato && precioPorKilo(dato)) || [];
          });
          const dato = await buscarTipo(s, p.ean, p.nombre, otros.length ? mediana(otros) : undefined);
          nuevos.push({ super: s, codigo: p.ean, dato });
          conocidos.set(`${s}|${p.ean}`, { dato, en: ahora });
        })
      );
      const fallo = res.find((r) => r.status === "rejected");
      if (fallo) {
        console.error(`Frescos de ${s}:`, fallo.reason);
        sinRespuesta.push(s);
      }
    })
  );
  if (nuevos.length > 0) {
    await sql`
      insert into super_precios (super, codigo, dato, consultado_en)
      select x.super, x.codigo, nullif(x.dato, 'null'::jsonb), now()
      from jsonb_to_recordset(${JSON.stringify(nuevos)}::jsonb)
        as x(super text, codigo text, dato jsonb)
      on conflict (super, codigo) do update
        set dato = excluded.dato, consultado_en = excluded.consultado_en
    `;
  }

  const precios: Precios = {};
  let masViejo = Infinity;
  for (const s of supers) {
    const columna: Record<string, Precio | null> = {};
    for (const p of productos) {
      const codigo = codigoDe(s, p);
      const previo = codigo ? conocidos.get(`${s}|${codigo}`) : undefined;
      if (previo) {
        columna[p.id] = esTipo(p.ean) ? porKilo(previo.dato) : previo.dato;
        masViejo = Math.min(masViejo, previo.en);
      } else if (!codigo) columna[p.id] = null;
    }
    precios[s] = columna;
  }
  return {
    precios,
    sinRespuesta,
    consultado: masViejo === Infinity ? null : new Date(masViejo).toISOString(),
  };
}

export const obtenerTickets = cache(async (): Promise<Ticket[]> => {
  if (!(await obtenerHogar())) return [];
  return (await sql`
    select t.id, t.super, t.fecha::text as fecha, t.total::float8 as total,
           t.medio_pago,
           coalesce(json_agg(json_build_object(
             'id', i.id, 'descripcion', i.descripcion,
             'cantidad', i.cantidad::float8, 'importe', i.importe::float8,
             'producto_id', i.producto_id) order by i.orden)
             filter (where i.id is not null), '[]') as items
    from super_tickets t left join super_ticket_items i on i.ticket_id = t.id
    group by t.id
    order by t.fecha desc, t.created_at desc
  `) as Ticket[];
});

export async function obtenerProductos(): Promise<Producto[]> {
  if (!(await obtenerHogar())) return [];
  return (await sql`
    select id, ean, nombre, marca, imagen from super_productos order by nombre
  `) as Producto[];
}

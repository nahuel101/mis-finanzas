"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { obtenerHogar } from "@/lib/compartido/datos";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { esCodigoInterno, esEan, normalizarFecha, normalizarTexto } from "@/lib/super/codigos";
import { TIPO_VALIDO, esTipo } from "@/lib/super/frescos";
import { buscarCodigos } from "@/lib/super/fuentes";
import { ErrorTicket, TIPOS_IMAGEN, leerTicket, type ArchivoTicket } from "@/lib/super/ticket";
import { MEDIOS, SUPERS, esSuper } from "@/lib/super/tipos";
import type { SuperId, TicketLeido } from "@/lib/super/tipos";

export interface Resultado {
  error: string | null;
}

const OK: Resultado = { error: null };
const SIN_SESION: Resultado = {
  error: "Tu sesión expiró. Volvé a iniciar sesión.",
};
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CENCOSUD: SuperId[] = ["jumbo", "disco", "vea"];

const refrescar = () => revalidatePath("/super", "layout");
const cantidadValida = (n: number) => Number.isFinite(n) && n > 0 && n < 10_000;
const recortar = (t: unknown, largo: number) =>
  String(t ?? "").trim().slice(0, largo);

/* ---------- Carrito ---------- */

export interface ProductoElegido {
  codigo: string;
  nombre: string;
  marca: string | null;
  imagen: string | null;
  /** En un tipo ("lomo"): el producto de cada súper que se compara. */
  equivalentes?: { super: string; codigo: string; nombre: string }[];
}

async function guardarProducto(p: ProductoElegido): Promise<string | null> {
  const nombre = recortar(p.nombre, 200);
  const [origen, interno] = p.codigo.split(":");
  const tipo = esTipo(p.codigo);
  const esPropio = Boolean(interno) && !tipo;
  const equivalentes = tipo
    ? (p.equivalentes ?? [])
        .filter((e) => esSuper(e.super) && /^\d{6,14}$/.test(e.codigo))
        .slice(0, SUPERS.length)
    : [];
  if (tipo && (!TIPO_VALIDO.test(p.codigo) || equivalentes.length === 0)) return null;
  if (!nombre) return null;
  if (!tipo && (esPropio ? !esSuper(origen) || !esCodigoInterno(interno) : !/^\d{6,14}$/.test(p.codigo))) {
    return null;
  }
  const imagen = /^https:\/\//.test(p.imagen ?? "") ? p.imagen!.slice(0, 500) : null;
  const filas = (await sql`
    insert into super_productos (ean, nombre, marca, imagen)
    values (${p.codigo}, ${nombre}, ${p.marca ? recortar(p.marca, 80) : null}, ${imagen})
    on conflict (ean) do update
      set imagen = coalesce(super_productos.imagen, excluded.imagen)
    returning id
  `) as { id: string }[];
  const id = filas[0].id;
  if (tipo) {
    // No pisa un similar que ya hayan elegido a mano.
    const filas = equivalentes.map((e) => ({ ...e, nombre: recortar(e.nombre, 200) }));
    await sql`
      insert into super_equivalencias (producto_id, super, codigo, nombre)
      select ${id}, x.super, x.codigo, x.nombre
      from jsonb_to_recordset(${JSON.stringify(filas)}::jsonb)
        as x(super text, codigo text, nombre text)
      on conflict do nothing
    `;
  }
  if (esPropio) {
    // Jumbo, Disco y Vea comparten la numeración interna.
    const cadena = CENCOSUD.includes(origen as SuperId) ? CENCOSUD : [origen];
    await sql`
      insert into super_equivalencias (producto_id, super, codigo, nombre)
      select ${id}, s, ${interno}, ${nombre} from unnest(${cadena}::text[]) s
      on conflict do nothing
    `;
  }
  return id;
}

export async function agregarAlCarrito(
  producto: ProductoElegido,
  cantidad = 1
): Promise<Resultado> {
  if (!(await obtenerHogar())) return SIN_SESION;
  if (!cantidadValida(cantidad)) return { error: "Cantidad inválida." };
  const id = await guardarProducto(producto);
  if (!id) return { error: "No se pudo agregar ese producto." };
  await sql`
    insert into super_carrito (producto_id, cantidad) values (${id}, ${cantidad})
    on conflict (producto_id) do update
      set cantidad = super_carrito.cantidad + excluded.cantidad
  `;
  refrescar();
  return OK;
}

/** Suma productos ya conocidos (los habituales). No duplica los que están. */
export async function agregarHabituales(
  items: { id: string; cantidad: number }[]
): Promise<Resultado> {
  if (!(await obtenerHogar())) return SIN_SESION;
  const validos = items.filter((i) => UUID.test(i.id) && cantidadValida(i.cantidad));
  if (validos.length === 0) return { error: "No hay productos para agregar." };
  await sql`
    insert into super_carrito (producto_id, cantidad)
    select x.id, x.cantidad
    from jsonb_to_recordset(${JSON.stringify(validos)}::jsonb)
      as x(id uuid, cantidad numeric)
    join super_productos p on p.id = x.id
    on conflict (producto_id) do nothing
  `;
  refrescar();
  return OK;
}

/** Con cantidad 0 lo saca del carrito. */
export async function cambiarCantidad(id: string, cantidad: number): Promise<Resultado> {
  if (!(await obtenerHogar())) return SIN_SESION;
  if (!UUID.test(id)) return { error: "Producto inválido." };
  if (cantidad === 0) {
    await sql`delete from super_carrito where producto_id = ${id}`;
  } else {
    if (!cantidadValida(cantidad)) return { error: "Cantidad inválida." };
    await sql`update super_carrito set cantidad = ${cantidad} where producto_id = ${id}`;
  }
  refrescar();
  return OK;
}

export async function vaciarCarrito(): Promise<Resultado> {
  if (!(await obtenerHogar())) return SIN_SESION;
  await sql`delete from super_carrito`;
  refrescar();
  return OK;
}

/** Vence los precios guardados del carrito para volver a consultarlos. */
export async function actualizarPrecios(): Promise<Resultado> {
  if (!(await obtenerHogar())) return SIN_SESION;
  await sql`
    update super_precios set consultado_en = 'epoch'
    where codigo in (
      select p.ean from super_carrito c join super_productos p on p.id = c.producto_id
      union
      select e.codigo from super_carrito c
      join super_equivalencias e on e.producto_id = c.producto_id
    )
  `;
  refrescar();
  return OK;
}

export async function elegirEquivalente(
  productoId: string,
  s: string,
  elegido: { codigo: string; nombre: string } | null
): Promise<Resultado> {
  if (!(await obtenerHogar())) return SIN_SESION;
  if (!UUID.test(productoId) || !esSuper(s)) return { error: "Datos inválidos." };
  if (!elegido) {
    await sql`
      delete from super_equivalencias where producto_id = ${productoId} and super = ${s}
    `;
  } else {
    if (!/^\d{6,14}$/.test(elegido.codigo)) return { error: "Producto inválido." };
    await sql`
      insert into super_equivalencias (producto_id, super, codigo, nombre)
      values (${productoId}, ${s}, ${elegido.codigo}, ${recortar(elegido.nombre, 200)})
      on conflict (producto_id, super) do update
        set codigo = excluded.codigo, nombre = excluded.nombre
    `;
  }
  refrescar();
  return OK;
}

/* ---------- Promociones y medios de pago ---------- */

export async function cambiarMedio(medio: string, activo: boolean): Promise<Resultado> {
  const hogar = await obtenerHogar();
  if (!hogar) return SIN_SESION;
  if (!MEDIOS.some((m) => m.id === medio)) return { error: "Medio inválido." };
  if (activo) {
    await sql`
      insert into super_medios (user_id, medio) values (${hogar.yo.id}, ${medio})
      on conflict do nothing
    `;
  } else {
    await sql`
      delete from super_medios where user_id = ${hogar.yo.id} and medio = ${medio}
    `;
  }
  refrescar();
  return OK;
}

/** Suma o saca un súper de los que comparo. Siempre queda al menos uno. */
export async function cambiarSuper(id: string, activo: boolean): Promise<Resultado> {
  const hogar = await obtenerHogar();
  if (!hogar) return SIN_SESION;
  if (!esSuper(id)) return { error: "Súper inválido." };
  if (activo) {
    await sql`
      delete from super_excluidos where user_id = ${hogar.yo.id} and super = ${id}
    `;
  } else {
    const otros = SUPERS.map((s) => s.id).filter((s) => s !== id);
    const filas = await sql`
      insert into super_excluidos (user_id, super)
      select ${hogar.yo.id}::uuid, ${id}::text
      where (
        select count(*) from super_excluidos
        where user_id = ${hogar.yo.id} and super = any(${otros}::text[])
      ) < ${otros.length}::int
      on conflict (user_id, super) do update set super = excluded.super
      returning super
    `;
    if (filas.length === 0) return { error: "Tiene que quedar al menos un súper." };
  }
  refrescar();
  return OK;
}

export async function guardarUsado(promo: string, monto: number): Promise<Resultado> {
  const hogar = await obtenerHogar();
  if (!hogar) return SIN_SESION;
  if (!/^[a-z]+-[\w-]{1,60}$/.test(promo)) return { error: "Promoción inválida." };
  if (!(monto >= 0 && monto < 1e9)) return { error: "Ingresá un monto válido." };
  await sql`
    insert into super_topes_usados (user_id, promo, mes, monto)
    values (${hogar.yo.id}, ${promo}, ${hoyArgentina().slice(0, 7)}, ${monto})
    on conflict (user_id, promo, mes) do update set monto = excluded.monto
  `;
  refrescar();
  return OK;
}

export interface PromoNueva {
  super: string;
  nombre: string;
  medio: string;
  porcentaje: number;
  dias: number[];
  desde: string;
  hasta: string;
  tope: number | null;
  topeMensual: boolean;
  minimo: number;
}

export async function guardarPromo(p: PromoNueva): Promise<Resultado> {
  const hogar = await obtenerHogar();
  if (!hogar) return SIN_SESION;
  const nombre = recortar(p.nombre, 60);
  if (!esSuper(p.super)) return { error: "Elegí un súper." };
  if (!MEDIOS.some((m) => m.id === p.medio)) return { error: "Elegí un medio de pago." };
  if (!nombre) return { error: "Poné un nombre." };
  if (!(p.porcentaje > 0 && p.porcentaje <= 100)) {
    return { error: "El porcentaje tiene que estar entre 1 y 100." };
  }
  if (!normalizarFecha(p.desde) || !normalizarFecha(p.hasta) || p.hasta < p.desde) {
    return { error: "Revisá las fechas de vigencia." };
  }
  if (p.tope !== null && !(p.tope > 0 && p.tope < 1e9)) return { error: "Tope inválido." };
  if (!(p.minimo >= 0 && p.minimo < 1e9)) return { error: "Mínimo inválido." };
  const dias = [...new Set(p.dias)].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
  await sql`
    insert into super_promos (super, nombre, medio, porcentaje, dias, desde, hasta,
      tope, tope_mensual, minimo, creado_por)
    values (${p.super}, ${nombre}, ${p.medio}, ${p.porcentaje}, ${dias}::int[],
      ${p.desde}, ${p.hasta}, ${p.tope}, ${p.topeMensual}, ${p.minimo}, ${hogar.yo.id})
  `;
  refrescar();
  return OK;
}

export async function eliminarPromo(clave: string): Promise<Resultado> {
  if (!(await obtenerHogar())) return SIN_SESION;
  const id = clave.replace(/^manual-/, "");
  if (!UUID.test(id)) return { error: "Promoción inválida." };
  await sql`delete from super_promos where id = ${id}`;
  refrescar();
  return OK;
}

/* ---------- Tickets ---------- */

export async function procesarTicket(
  form: FormData
): Promise<{ error: string } | { ticket: TicketLeido }> {
  if (!(await obtenerHogar())) return { error: SIN_SESION.error! };
  const archivos: ArchivoTicket[] = [];
  for (const f of form.getAll("archivos").slice(0, 5)) {
    if (!(f instanceof File) || f.size === 0) continue;
    const tipo = f.type;
    if (tipo !== "application/pdf" && !TIPOS_IMAGEN.some((t) => t === tipo)) {
      return { error: "Subí una foto (JPG, PNG) o un PDF." };
    }
    archivos.push({
      tipo: tipo as ArchivoTicket["tipo"],
      datos: Buffer.from(await f.arrayBuffer()).toString("base64"),
    });
  }
  if (archivos.length === 0) return { error: "Elegí al menos una foto." };
  try {
    return { ticket: await leerTicket(archivos) };
  } catch (e) {
    if (e instanceof ErrorTicket) return { error: e.message };
    throw e;
  }
}

/** Nombre comercial de los códigos nuevos, según el primer súper que lo tenga. */
async function nombrarCodigos(codigos: string[]) {
  const mapa = new Map<string, { nombre: string; marca: string | null; imagen: string | null }>();
  if (codigos.length === 0) return mapa;
  const res = await Promise.allSettled(SUPERS.map((s) => buscarCodigos(s.id, codigos)));
  for (const r of res) {
    if (r.status !== "fulfilled") continue;
    for (const [codigo, p] of r.value) if (!mapa.has(codigo)) mapa.set(codigo, p);
  }
  return mapa;
}

/** Guarda un ticket nuevo o, con `id`, reemplaza los datos de uno guardado. */
export async function guardarTicket(
  t: TicketLeido,
  id: string | null = null
): Promise<Resultado> {
  const hogar = await obtenerHogar();
  if (!hogar) return SIN_SESION;
  if (id !== null && !UUID.test(id)) return { error: "Ticket inválido." };
  const s = esSuper(t.super) ? t.super : "otro";
  if (!normalizarFecha(t.fecha)) return { error: "Elegí la fecha de la compra." };
  if (t.fecha > hoyArgentina()) return { error: "La fecha no puede ser futura." };
  if (!(t.total >= 0 && t.total < 1e10)) return { error: "Revisá el total." };
  const items = t.items
    .slice(0, 300)
    .map((i) => ({ ...i, descripcion: recortar(i.descripcion, 200) }))
    .filter((i) => i.descripcion);
  if (items.length === 0) return { error: "Cargá al menos un producto." };
  if (items.some((i) => !cantidadValida(i.cantidad) || !(Math.abs(i.importe) < 1e10))) {
    return { error: "Hay un producto con cantidad o importe inválido." };
  }

  const repetido = await sql`
    select 1 from super_tickets
    where super = ${s} and fecha = ${t.fecha} and total = ${t.total}
      and id is distinct from ${id}::uuid
    limit 1
  `;
  if (repetido.length > 0) return { error: "Ese ticket ya está cargado." };

  // 1) Por código de barras. 2) Por cómo se vinculó antes esa descripción.
  const eans = [...new Set(items.flatMap((i) => (i.ean && esEan(i.ean) ? [i.ean] : [])))];
  const conocidos = (await sql`
    select id, ean from super_productos where ean = any(${eans}::text[])
  `) as { id: string; ean: string }[];
  const porEan = new Map(conocidos.map((c) => [c.ean, c.id]));
  const nuevos = eans.filter((e) => !porEan.has(e));
  const nombres = await nombrarCodigos(nuevos);
  if (nuevos.length > 0) {
    const filas = nuevos.map((ean) => ({
      ean,
      nombre: nombres.get(ean)?.nombre ?? items.find((i) => i.ean === ean)!.descripcion,
      marca: nombres.get(ean)?.marca ?? null,
      imagen: nombres.get(ean)?.imagen ?? null,
    }));
    const creados = (await sql`
      insert into super_productos (ean, nombre, marca, imagen)
      select x.ean, x.nombre, x.marca, x.imagen
      from jsonb_to_recordset(${JSON.stringify(filas)}::jsonb)
        as x(ean text, nombre text, marca text, imagen text)
      on conflict (ean) do update set nombre = super_productos.nombre
      returning id, ean
    `) as { id: string; ean: string }[];
    for (const c of creados) porEan.set(c.ean, c.id);
  }
  const vinculos = (await sql`
    select distinct on (i.descripcion) i.descripcion, i.producto_id
    from super_ticket_items i join super_tickets t on t.id = i.ticket_id
    where t.super = ${s} and i.producto_id is not null
    order by i.descripcion, t.fecha desc
  `) as { descripcion: string; producto_id: string }[];
  const porTexto = new Map(
    vinculos.map((v) => [normalizarTexto(v.descripcion), v.producto_id])
  );

  // 3) Al corregir, el producto con el que ya estaba identificado, si sigue existiendo.
  const previos = items.flatMap((i) => (i.producto_id && UUID.test(i.producto_id) ? [i.producto_id] : []));
  const existentes = new Set(
    ((await sql`
      select id from super_productos where id = any(${previos}::uuid[])
    `) as { id: string }[]).map((p) => p.id)
  );

  const filas = items.map((i, orden) => ({
    orden,
    descripcion: i.descripcion,
    cantidad: i.cantidad,
    importe: i.importe,
    producto_id:
      (i.producto_id && existentes.has(i.producto_id) ? i.producto_id : null) ??
      (i.ean && porEan.get(i.ean)) ??
      porTexto.get(normalizarTexto(i.descripcion)) ?? null,
  }));
  const medio = t.medio_pago ? recortar(t.medio_pago, 80) : null;
  if (id) {
    // Todo en una consulta: si algo falla, el ticket queda como estaba.
    const cambiados = await sql`
      with ticket as (
        update super_tickets
        set super = ${s}, fecha = ${t.fecha}, total = ${t.total}, medio_pago = ${medio}
        where id = ${id}
        returning id
      ), viejos as (
        delete from super_ticket_items where ticket_id in (select id from ticket)
      )
      insert into super_ticket_items (ticket_id, orden, descripcion, cantidad, importe, producto_id)
      select ticket.id, x.orden, x.descripcion, x.cantidad, x.importe, x.producto_id
      from ticket, jsonb_to_recordset(${JSON.stringify(filas)}::jsonb)
        as x(orden int, descripcion text, cantidad numeric, importe numeric, producto_id uuid)
      returning ticket_id
    `;
    if (cambiados.length === 0) return { error: "Ese ticket ya no existe." };
    refrescar();
    return OK;
  }
  await sql`
    with nuevo as (
      insert into super_tickets (super, fecha, total, medio_pago, creado_por)
      values (${s}, ${t.fecha}, ${t.total},
        ${medio}, ${hogar.yo.id})
      returning id
    )
    insert into super_ticket_items (ticket_id, orden, descripcion, cantidad, importe, producto_id)
    select nuevo.id, x.orden, x.descripcion, x.cantidad, x.importe, x.producto_id
    from nuevo, jsonb_to_recordset(${JSON.stringify(filas)}::jsonb)
      as x(orden int, descripcion text, cantidad numeric, importe numeric, producto_id uuid)
  `;
  refrescar();
  return OK;
}

export async function eliminarTicket(id: string): Promise<Resultado> {
  if (!(await obtenerHogar())) return SIN_SESION;
  if (!UUID.test(id)) return { error: "Ticket inválido." };
  await sql`delete from super_tickets where id = ${id}`;
  refrescar();
  return OK;
}

/** Vincula una descripción de ticket con un producto, en todos los tickets. */
export async function vincularDescripcion(
  descripcion: string,
  producto: ProductoElegido
): Promise<Resultado> {
  if (!(await obtenerHogar())) return SIN_SESION;
  const id = await guardarProducto(producto);
  if (!id) return { error: "No se pudo vincular ese producto." };
  const texto = normalizarTexto(descripcion);
  const sueltos = (await sql`
    select distinct descripcion from super_ticket_items where producto_id is null
  `) as { descripcion: string }[];
  const iguales = sueltos
    .map((f) => f.descripcion)
    .filter((d) => normalizarTexto(d) === texto);
  await sql`
    update super_ticket_items set producto_id = ${id}
    where producto_id is null and descripcion = any(${iguales}::text[])
  `;
  refrescar();
  return OK;
}

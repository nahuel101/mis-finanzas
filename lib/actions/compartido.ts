"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { parseMonto } from "@/lib/compartido/calculos";
import { cotizacionMEP } from "@/lib/compartido/cotizacion";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { obtenerHogar } from "@/lib/compartido/datos";

export interface EstadoForm {
  error: string | null;
  ok?: boolean;
}

const SIN_SESION = { error: "Tu sesión expiró. Volvé a iniciar sesión." };
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const texto = (f: FormData, campo: string) =>
  String(f.get(campo) ?? "").trim();

const refrescar = () => revalidatePath("/", "layout");

/** Crea o edita un gasto o un pago entre las dos personas. */
export async function guardarMovimiento(
  _previo: EstadoForm,
  form: FormData
): Promise<EstadoForm> {
  const hogar = await obtenerHogar();
  if (!hogar) return SIN_SESION;

  const id = texto(form, "id");
  const tipo = texto(form, "tipo") === "pago" ? "pago" : "gasto";
  const monto = parseMonto(texto(form, "monto"));
  const moneda = texto(form, "moneda");
  const fecha = texto(form, "fecha");
  const pagador = texto(form, "pagado_por");
  const categoria = tipo === "gasto" ? texto(form, "categoria_id") : null;
  const descripcion =
    texto(form, "descripcion") || (tipo === "pago" ? "Pago" : "");

  if (!(monto > 0) || monto >= 1e12) return { error: "Ingresá un monto válido." };
  if (moneda !== "ARS" && moneda !== "USD") return { error: "Moneda inválida." };
  if (!FECHA.test(fecha)) return { error: "Elegí una fecha." };
  if (tipo === "gasto" && !UUID.test(categoria ?? "")) {
    return { error: "Elegí una categoría." };
  }
  if (!descripcion) return { error: "Escribí qué fue el gasto." };

  const pagadoPor = pagador === "ambos" && tipo === "gasto" ? null : pagador;
  if (pagadoPor && !hogar.miembros.some((m) => m.id === pagadoPor)) {
    return { error: "Elegí quién pagó." };
  }
  if (tipo === "pago" && !hogar.otro) {
    return { error: "Primero creá la cuenta de tu pareja." };
  }

  let parteOtro = 0;
  if (tipo === "pago") {
    parteOtro = monto;
  } else if (pagadoPor) {
    // "mi_parte" es el porcentaje del gasto que me corresponde a mí.
    const miParte = Number(texto(form, "mi_parte").replace(",", "."));
    if (!(miParte >= 0 && miParte <= 100)) {
      return { error: "El porcentaje tiene que estar entre 0 y 100." };
    }
    const delOtro = pagadoPor === hogar.yo.id ? 100 - miParte : miParte;
    const exacta = texto(form, "parte_exacta");
    parteOtro = exacta
      ? Math.min(monto, Math.max(0, Number(exacta)))
      : Math.round(monto * delOtro) / 100;
  }

  const cotizacion = await cotizacionMEP(fecha);

  if (id) {
    if (!UUID.test(id)) return { error: "Movimiento inválido." };
    // La cotización guardada solo se recalcula si cambia la fecha.
    await sql`
      update movimientos set
        cotizacion = case when fecha = ${fecha}::date
          then coalesce(cotizacion, ${cotizacion}) else ${cotizacion} end,
        fecha = ${fecha}, descripcion = ${descripcion},
        categoria_id = ${categoria}, monto = ${monto}, moneda = ${moneda},
        pagado_por = ${pagadoPor}, parte_otro = ${parteOtro}
      where id = ${id}
    `;
  } else {
    await sql`
      insert into movimientos (tipo, fecha, descripcion, categoria_id, monto,
        moneda, pagado_por, parte_otro, cotizacion, creado_por)
      values (${tipo}, ${fecha}, ${descripcion}, ${categoria}, ${monto},
        ${moneda}, ${pagadoPor}, ${parteOtro}, ${cotizacion}, ${hogar.yo.id})
    `;
  }

  refrescar();
  return { error: null, ok: true };
}

export async function eliminarMovimiento(id: string) {
  if (!(await obtenerHogar()) || !UUID.test(id)) return;
  await sql`delete from movimientos where id = ${id}`;
  refrescar();
}

/** Registra el gasto recurrente de un mes, dividido a medias. */
export async function registrarRecurrente(form: FormData) {
  const hogar = await obtenerHogar();
  if (!hogar) return;

  const id = texto(form, "recurrente_id");
  const periodo = texto(form, "periodo");
  const pagador = texto(form, "pagado_por");
  if (!UUID.test(id) || !/^\d{4}-\d{2}-01$/.test(periodo)) return;

  const pagadoPor = pagador === "ambos" ? null : pagador;
  if (pagadoPor && !hogar.miembros.some((m) => m.id === pagadoPor)) return;

  const filas = (await sql`
    select descripcion, categoria_id, monto::float8 as monto, moneda, dia
    from recurrentes where id = ${id} and activo
  `) as {
    descripcion: string;
    categoria_id: string;
    monto: number;
    moneda: string;
    dia: number;
  }[];
  const r = filas[0];
  if (!r) return;

  const hoy = hoyArgentina();
  const delPeriodo = `${periodo.slice(0, 7)}-${String(r.dia).padStart(2, "0")}`;
  const fecha = periodo.slice(0, 7) === hoy.slice(0, 7) ? hoy : delPeriodo;
  const parteOtro = pagadoPor ? Math.round(r.monto * 50) / 100 : 0;
  const cotizacion = await cotizacionMEP(fecha);

  await sql`
    insert into movimientos (fecha, descripcion, categoria_id, monto, moneda,
      pagado_por, parte_otro, cotizacion, recurrente_id, periodo, creado_por)
    values (${fecha}, ${r.descripcion}, ${r.categoria_id}, ${r.monto},
      ${r.moneda}, ${pagadoPor}, ${parteOtro}, ${cotizacion}, ${id},
      ${periodo}, ${hogar.yo.id})
    on conflict (recurrente_id, periodo) where recurrente_id is not null
    do nothing
  `;
  refrescar();
}

export async function guardarRecurrente(
  _previo: EstadoForm,
  form: FormData
): Promise<EstadoForm> {
  if (!(await obtenerHogar())) return SIN_SESION;
  const id = texto(form, "id");
  const descripcion = texto(form, "descripcion");
  const categoria = texto(form, "categoria_id");
  const monto = parseMonto(texto(form, "monto"));
  const moneda = texto(form, "moneda");
  const dia = Number(texto(form, "dia"));
  const activo = form.get("activo") !== null;

  if (!descripcion) return { error: "Escribí un nombre." };
  if (!UUID.test(categoria)) return { error: "Elegí una categoría." };
  if (!(monto > 0)) return { error: "Ingresá un monto válido." };
  if (moneda !== "ARS" && moneda !== "USD") return { error: "Moneda inválida." };
  if (!Number.isInteger(dia) || dia < 1 || dia > 28) {
    return { error: "El día tiene que estar entre 1 y 28." };
  }

  if (UUID.test(id)) {
    await sql`
      update recurrentes set descripcion = ${descripcion},
        categoria_id = ${categoria}, monto = ${monto}, moneda = ${moneda},
        dia = ${dia}, activo = ${activo}
      where id = ${id}
    `;
  } else {
    const desde = `${hoyArgentina().slice(0, 7)}-01`;
    await sql`
      insert into recurrentes (descripcion, categoria_id, monto, moneda, dia, desde)
      values (${descripcion}, ${categoria}, ${monto}, ${moneda}, ${dia}, ${desde})
    `;
  }
  refrescar();
  return { error: null, ok: true };
}

export async function guardarCategoriaCompartida(
  _previo: EstadoForm,
  form: FormData
): Promise<EstadoForm> {
  if (!(await obtenerHogar())) return SIN_SESION;
  const id = texto(form, "id");
  const nombre = texto(form, "nombre").slice(0, 40);
  const icono = texto(form, "icono").slice(0, 20) || "pin";
  if (!nombre) return { error: "Ingresá un nombre." };

  const repetida = await sql`
    select id from categorias_compartidas
    where lower(nombre) = lower(${nombre})
      and id::text <> ${id}
  `;
  if (repetida.length > 0) return { error: "Ya existe esa categoría." };

  if (UUID.test(id)) {
    await sql`
      update categorias_compartidas set nombre = ${nombre}, icono = ${icono}
      where id = ${id}
    `;
  } else {
    await sql`
      insert into categorias_compartidas (nombre, icono, orden)
      select ${nombre}, ${icono}, coalesce(max(orden), 0) + 1
      from categorias_compartidas
    `;
  }
  refrescar();
  return { error: null, ok: true };
}

export async function eliminarCategoriaCompartida(
  _previo: EstadoForm,
  form: FormData
): Promise<EstadoForm> {
  if (!(await obtenerHogar())) return SIN_SESION;
  const id = texto(form, "id");
  if (!UUID.test(id)) return { error: "Categoría inválida." };

  const usos = (await sql`
    select (select count(*) from movimientos where categoria_id = ${id})
         + (select count(*) from recurrentes where categoria_id = ${id}) as n
  `) as { n: string }[];
  if (Number(usos[0].n) > 0) {
    return { error: "Tiene gastos cargados. Cambiales la categoría primero." };
  }
  await sql`delete from categorias_compartidas where id = ${id}`;
  refrescar();
  return { error: null, ok: true };
}

export async function guardarNombre(
  _previo: EstadoForm,
  form: FormData
): Promise<EstadoForm> {
  const hogar = await obtenerHogar();
  if (!hogar) return SIN_SESION;
  const nombre = texto(form, "nombre").slice(0, 30);
  if (!nombre) return { error: "Ingresá un nombre." };
  await sql`update users set nombre = ${nombre} where id = ${hogar.yo.id}`;
  refrescar();
  return { error: null, ok: true };
}

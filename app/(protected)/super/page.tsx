import Link from "next/link";
import { Suspense } from "react";
import CarritoClient from "@/components/super/CarritoClient";
import Comparacion from "@/components/super/Comparacion";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { analizar } from "@/lib/super/calculo";
import { calcularConsumo } from "@/lib/super/consumo";
import {
  obtenerCarrito,
  obtenerMedios,
  obtenerPrecios,
  obtenerProductos,
  obtenerPromos,
  obtenerTickets,
  obtenerUsados,
} from "@/lib/super/datos";

export const maxDuration = 30;

export default async function SuperPage() {
  const [carrito, tickets, productos] = await Promise.all([
    obtenerCarrito(),
    obtenerTickets(),
    obtenerProductos(),
  ]);
  const enCarrito = new Set(carrito.map((i) => i.id));
  const habituales = calcularConsumo(tickets, productos, hoyArgentina())
    .filter((c) => c.tocaReponer && c.producto && !enCarrito.has(c.producto.id))
    .map((c) => ({
      id: c.producto!.id,
      nombre: c.nombre,
      cantidad: Math.max(1, Math.round(c.porCompra)),
    }));

  return (
    <div className="grid min-w-0 gap-8 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <CarritoClient carrito={carrito} habituales={habituales} />
      {carrito.length > 0 ? (
        <Suspense
          fallback={
            <p className="py-10 text-center text-sm text-mist">Consultando los siete súper…</p>
          }
        >
          <Resultado />
        </Suspense>
      ) : (
        <div className="hidden rounded-2xl border border-border p-8 text-sm text-mist lg:block">
          Con los productos cargados, acá vas a ver en qué súper y qué día te conviene comprar.
        </div>
      )}
    </div>
  );
}

async function Resultado() {
  const carrito = await obtenerCarrito();
  const [{ precios, sinRespuesta, consultado }, { promos, avisos }, medios, usados] =
    await Promise.all([
      obtenerPrecios(carrito),
      obtenerPromos(),
      obtenerMedios(),
      obtenerUsados(),
    ]);
  const hoy = hoyArgentina();
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {medios.length === 0 && (
        <p className="rounded-xl border border-acento-borde bg-acento-fondo p-3 text-sm text-paper">
          Todavía no marcaste tus medios de pago, así que no se aplica ninguna promo.{" "}
          <Link href="/super/promos" className="text-gold">
            Elegirlos
          </Link>
        </p>
      )}
      <Comparacion
        carrito={carrito}
        precios={precios}
        analisis={analizar(carrito, precios, promos, medios, usados, hoy)}
        hoy={hoy}
        consultado={consultado}
        sinRespuesta={sinRespuesta}
        avisosPromos={avisos}
      />
    </div>
  );
}

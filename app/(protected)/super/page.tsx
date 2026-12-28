import Link from "next/link";
import { Suspense, cache } from "react";
import Comparacion from "@/components/super/Comparacion";
import Resumen from "@/components/super/Resumen";
import Tienda from "@/components/super/Tienda";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { analizar } from "@/lib/super/calculo";
import { calcularConsumo } from "@/lib/super/consumo";
import {
  obtenerCarrito,
  obtenerMedios,
  obtenerPrecios,
  obtenerProductos,
  obtenerPromos,
  obtenerSupers,
  obtenerTickets,
  obtenerUsados,
} from "@/lib/super/datos";

export const maxDuration = 30;

export default async function SuperPage() {
  const [carrito, tickets, productos, supers] = await Promise.all([
    obtenerCarrito(),
    obtenerTickets(),
    obtenerProductos(),
    obtenerSupers(),
  ]);
  const enCarrito = new Set(carrito.map((i) => i.id));
  const habituales = calcularConsumo(tickets, productos, hoyArgentina())
    .filter((c) => c.tocaReponer && c.producto && !enCarrito.has(c.producto.id))
    .map((c) => ({
      id: c.producto!.id,
      nombre: c.nombre,
      cantidad: c.sugerida,
    }));

  return (
    <Tienda
      carrito={carrito}
      supers={supers}
      habituales={habituales}
      comparacion={
        carrito.length > 0 && (
          <Suspense
            fallback={
              <p className="py-10 text-center text-sm text-mist">Consultando {supers.length} súper…</p>
            }
          >
            <Resultado />
          </Suspense>
        )
      }
      resumen={
        carrito.length > 0
          ? {
              franja: (
                <Suspense
                  fallback={
                    <p className="flex min-h-16 items-center rounded-2xl bg-cartel px-4 text-sm font-medium text-cartel-tinta">
                      Buscando dónde te conviene…
                    </p>
                  }
                >
                  <Respuesta forma="franja" />
                </Suspense>
              ),
              changuito: (
                <Suspense fallback={<p className="text-sm text-mist">Calculando el total…</p>}>
                  <Respuesta forma="changuito" />
                </Suspense>
              ),
              monto: (
                <Suspense fallback={null}>
                  <Respuesta forma="monto" />
                </Suspense>
              ),
            }
          : null
      }
    />
  );
}

/** Se usa en varios lugares de la pantalla: se calcula una sola vez por pedido. */
const calcular = cache(async () => {
  const carrito = await obtenerCarrito();
  const [{ precios, sinRespuesta, consultado }, { promos, avisos }, medios, usados, supers] =
    await Promise.all([
      obtenerPrecios(carrito),
      obtenerPromos(),
      obtenerMedios(),
      obtenerUsados(),
      obtenerSupers(),
    ]);
  const hoy = hoyArgentina();
  return {
    carrito,
    supers,
    precios,
    medios,
    hoy,
    consultado,
    sinRespuesta,
    avisos,
    analisis: analizar(carrito, precios, promos, medios, usados, hoy),
  };
});

async function Respuesta({ forma }: { forma: "franja" | "changuito" | "monto" }) {
  const { analisis, hoy } = await calcular();
  return <Resumen mejor={analisis.ranking[0]} hoy={hoy} forma={forma} />;
}

async function Resultado() {
  const { carrito, supers, precios, medios, hoy, consultado, sinRespuesta, avisos, analisis } =
    await calcular();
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
        supers={supers}
        precios={precios}
        analisis={analisis}
        hoy={hoy}
        consultado={consultado}
        sinRespuesta={sinRespuesta}
        avisosPromos={avisos}
      />
    </div>
  );
}

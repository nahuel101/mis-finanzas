import Link from "next/link";
import ConsumoClient from "@/components/super/ConsumoClient";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { calcularConsumo } from "@/lib/super/consumo";
import { obtenerCarrito, obtenerProductos, obtenerTickets } from "@/lib/super/datos";

export default async function ConsumoPage() {
  const [tickets, productos, carrito] = await Promise.all([
    obtenerTickets(),
    obtenerProductos(),
    obtenerCarrito(),
  ]);
  if (tickets.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-mist">
        Cuando cargues tickets, acá vas a ver qué comprás, cada cuánto y cómo cambió el precio.{" "}
        <Link href="/super/tickets" className="text-gold">
          Cargar el primero
        </Link>
      </p>
    );
  }
  return (
    <ConsumoClient
      consumo={calcularConsumo(tickets, productos, hoyArgentina())}
      enCarrito={carrito.map((i) => i.id)}
    />
  );
}

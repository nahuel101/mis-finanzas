import { plata } from "@/lib/compartido/formato";
import type { Opcion } from "@/lib/super/calculo";
import { cualquierDia, cuando } from "./cuando";
import Insignia from "./Insignia";

/** La respuesta en una línea, para verla sin bajar hasta la comparación. */
export default function Resumen({
  mejor,
  hoy,
  forma,
}: {
  mejor: Opcion | undefined;
  hoy: string;
  /** Franja arriba en el celular, dentro del changuito o solo el monto. */
  forma: "franja" | "changuito" | "monto";
}) {
  if (!mejor) {
    return forma === "changuito" ? (
      <p className="text-sm text-mist">Todavía no hay precios para tu lista.</p>
    ) : null;
  }
  const total = <span className="font-mono-num whitespace-nowrap">{plata(mejor.comparable)}</span>;
  if (forma === "monto") return <> · {total}</>;

  const dia = mejor.promo ? cuando(mejor.fecha, hoy) : cualquierDia(mejor);
  const otros = mejor.faltantes.length > 0 && (
    <span className="block text-xs">
      Con {mejor.faltantes.length} {mejor.faltantes.length === 1 ? "producto" : "productos"} de otro
      súper
    </span>
  );
  if (forma === "franja") {
    return (
      <a
        href="#respuesta"
        className="flex min-h-16 items-center justify-between gap-3 rounded-2xl bg-cartel px-4 py-2.5 text-cartel-tinta"
      >
        <span className="min-w-0 text-sm leading-snug">
          <span className="block">Te conviene</span>
          <Insignia id={mejor.super} /> <span className="font-semibold">{dia}</span>
          {otros}
        </span>
        <strong className="shrink-0 text-2xl font-extrabold tracking-tight">{total}</strong>
      </a>
    );
  }
  return (
    <p className="flex items-end justify-between gap-3 text-sm leading-snug text-paper">
      <span className="min-w-0">
        <Insignia id={mejor.super} /> {dia}
        {otros}
      </span>
      <strong className="shrink-0 text-xl font-extrabold tracking-tight">{total}</strong>
    </p>
  );
}

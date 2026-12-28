import { plata } from "@/lib/compartido/formato";
import { diaSemana, sumarDias, type Analisis } from "@/lib/super/calculo";
import { DIAS } from "@/lib/super/tipos";
import { cualquierDia, cuando } from "./cuando";
import { ahorroPorPromo, hayMejorDia } from "./cuentas";
import Insignia from "./Insignia";

/** La respuesta en corto, para verla mientras se arma la lista. */
export default function Resumen({
  analisis: { ranking, porDia },
  hoy,
  forma,
}: {
  analisis: Analisis;
  hoy: string;
  /** Dónde conviene con su semana, el total en cada súper o solo el monto. */
  forma: "respuesta" | "supers" | "monto";
}) {
  const mejor = ranking[0];
  if (!mejor) {
    return forma === "respuesta" ? <p>Todavía no hay precios para tu lista.</p> : null;
  }
  if (forma === "monto") {
    return <span className="font-mono-num whitespace-nowrap"> · {plata(mejor.comparable)}</span>;
  }

  if (forma === "supers") {
    const maximo = Math.max(...ranking.map((o) => o.comparable));
    return (
      <>
        <h2 className="font-bold text-paper">En cada súper</h2>
        <ul className="mt-2 flex flex-col gap-3">
          {ranking.map((o) => (
            <li key={o.super} className="text-sm">
              <p className="flex items-center justify-between gap-3 text-paper">
                <Insignia id={o.super} />
                <span className="font-mono-num font-semibold">{plata(o.comparable)}</span>
              </p>
              <span
                aria-hidden
                className={`mt-1.5 block h-1.5 rounded-full ${o === mejor ? "bg-verde" : "bg-mist-dim/40"}`}
                style={{ width: `${(o.comparable / maximo) * 100}%` }}
              />
              <span className="mt-1 block text-xs text-mist">
                {o.promo ? cuando(o.fecha, hoy) : cualquierDia(o)}
                {o.faltantes.length > 0 &&
                  `, con ${o.faltantes.length} ${o.faltantes.length === 1 ? "producto" : "productos"} de otro súper`}
              </span>
            </li>
          ))}
        </ul>
      </>
    );
  }

  const ahorro = ahorroPorPromo(ranking);
  const destacar = hayMejorDia(porDia, mejor);
  // Con seis cifras los montos no entran en siete columnas.
  const largo = porDia.some((o) => o.comparable >= 99_999.5);
  return (
    <>
      <h2 className="font-semibold leading-relaxed">
        Te conviene <Insignia id={mejor.super} className="text-base" />{" "}
        <span className="inline-block">
          {mejor.promo ? cuando(mejor.fecha, hoy) : cualquierDia(mejor)}
        </span>
      </h2>
      <p className="font-mono-num mt-1 text-[2.75rem] font-extrabold leading-none tracking-tight">
        {plata(mejor.comparable)}
      </p>
      {ahorro > 0 && mejor.promo && (
        <p className="mt-2 text-sm leading-snug">
          <strong className="text-gold">Ahorrás {plata(ahorro)}</strong> con {mejor.promo.porcentaje}%{" "}
          {mejor.promo.nombre}
          {mejor.promo.canal === "sucursal" && ", solo en sucursal"}
          {mejor.promo.canal === "online" && ", solo online"}.
        </p>
      )}
      {mejor.faltantes.length > 0 && (
        <p className="mt-1 text-sm leading-snug">
          Incluye {mejor.faltantes.length} {mejor.faltantes.length === 1 ? "producto" : "productos"} de
          otro súper.
        </p>
      )}
      {destacar && (
        <ul
          aria-label="Total de cada día"
          className={`mt-4 grid gap-0.5 text-center text-xs ${largo ? "grid-cols-4" : "grid-cols-7"}`}
        >
          {Array.from({ length: 7 }, (_, n) => sumarDias(hoy, n)).map((fecha) => {
            const o = porDia.find((d) => d.fecha === fecha);
            const gana = o?.comparable === mejor.comparable;
            return (
              <li
                key={fecha}
                className={`min-w-0 rounded-lg py-1.5 leading-snug ${gana ? "bg-verde text-white" : "bg-surface text-paper"}`}
              >
                <span className="block font-medium">
                  {fecha === hoy ? "Hoy" : DIAS[diaSemana(fecha)]}
                  <br />
                  {Number(fecha.slice(8))}
                </span>
                <span
                  className={`font-mono-num block text-[11px] tracking-tighter ${gana ? "font-bold" : "text-mist"}`}
                >
                  {o ? plata(o.comparable).slice(2) : "Cierra"}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

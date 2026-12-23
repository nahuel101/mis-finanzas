import { nombreSuper } from "@/lib/super/tipos";

/** Fondo y letra de cada cadena, para reconocerla de un vistazo. */
const COLORES: Record<string, [string, string]> = {
  coto: ["#d3122a", "#ffffff"],
  carrefour: ["#1a4fa0", "#ffffff"],
  jumbo: ["#00793d", "#ffffff"],
  disco: ["#8f1027", "#ffffff"],
  vea: ["#ffb300", "#231700"],
  dia: ["#e8430f", "#ffffff"],
  changomas: ["#5b2d8c", "#ffffff"],
};

export default function Insignia({
  id,
  className = "text-xs",
}: {
  id: string;
  className?: string;
}) {
  const [fondo, letra] = COLORES[id] ?? ["#5a6660", "#ffffff"];
  return (
    <span
      style={{ background: fondo, color: letra }}
      className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 font-bold leading-snug ${className}`}
    >
      {nombreSuper(id)}
    </span>
  );
}

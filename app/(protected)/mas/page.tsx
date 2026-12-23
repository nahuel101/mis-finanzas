import Link from "next/link";
import Icono from "@/components/compartido/Icono";
import SelectorTema from "@/components/SelectorTema";
import { obtenerTema } from "@/lib/tema";

const SECCIONES = [
  {
    href: "/super",
    icono: "carrito",
    titulo: "Supermercado",
    detalle: "Dónde y qué día conviene comprar, según tus promos",
  },
  {
    href: "/categorias",
    icono: "etiqueta",
    titulo: "Categorías y alquiler",
    detalle: "Categorías compartidas y gastos de todos los meses",
  },
  { href: "/cuenta", icono: "personas", titulo: "Cuentas", detalle: "Nombres, pareja y sesión" },
  { href: "/ingresos", icono: "billete", titulo: "Mis ingresos", detalle: "Solo los ves vos" },
  { href: "/inversiones", icono: "tendencia", titulo: "Mis inversiones", detalle: "Solo las ves vos" },
  { href: "/notas", icono: "nota", titulo: "Mis notas", detalle: "Solo las ves vos" },
];

export default async function MasPage() {
  const tema = await obtenerTema();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-lg font-medium text-paper">Más</h1>
      <ul className="flex flex-col gap-2">
        {SECCIONES.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"
            >
              <Icono nombre={s.icono} className="h-5 w-5 text-mist" />
              <span>
                <span className="block text-sm text-paper">{s.titulo}</span>
                <span className="block text-xs text-mist">{s.detalle}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <SelectorTema actual={tema} />
    </div>
  );
}

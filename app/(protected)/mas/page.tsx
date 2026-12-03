import Link from "next/link";

const SECCIONES = [
  {
    href: "/categorias",
    icono: "🏷️",
    titulo: "Categorías y alquiler",
    detalle: "Categorías compartidas y gastos de todos los meses",
  },
  { href: "/cuenta", icono: "👥", titulo: "Cuentas", detalle: "Nombres, pareja y sesión" },
  { href: "/ingresos", icono: "💵", titulo: "Mis ingresos", detalle: "Solo los ves vos" },
  { href: "/inversiones", icono: "📈", titulo: "Mis inversiones", detalle: "Solo las ves vos" },
  { href: "/notas", icono: "📝", titulo: "Mis notas", detalle: "Solo las ves vos" },
];

export default function MasPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold text-paper">Más</h1>
      <ul className="flex flex-col gap-2">
        {SECCIONES.map((s) => (
          <li key={s.href}>
            <Link
              href={s.href}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4"
            >
              <span className="text-2xl" aria-hidden="true">
                {s.icono}
              </span>
              <span>
                <span className="block text-sm text-paper">{s.titulo}</span>
                <span className="block text-xs text-mist">{s.detalle}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

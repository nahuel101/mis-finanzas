import BottomNav from "@/components/BottomNav";
import LogoMark from "@/components/LogoMark";
import LogoutButton from "@/components/LogoutButton";
import {
  obtenerCategoriasCompartidas,
  obtenerHogar,
  obtenerMovimientos,
} from "@/lib/compartido/datos";
import { hoyArgentina } from "@/lib/compartido/fechas";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hogar = await obtenerHogar();
  if (!hogar) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-sm text-mist">Tu sesión ya no es válida.</p>
        <LogoutButton />
      </main>
    );
  }

  const [categorias, movimientos] = await Promise.all([
    obtenerCategoriasCompartidas(),
    obtenerMovimientos(),
  ]);
  // Última categoría usada para cada descripción (la lista viene de más nueva a más vieja).
  const sugerencias: Record<string, string> = {};
  for (const m of movimientos) {
    const clave = m.descripcion.trim().toLowerCase();
    if (m.categoria_id && !sugerencias[clave]) sugerencias[clave] = m.categoria_id;
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <header
        className="flex items-center gap-2 px-5 pb-2"
        style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}
      >
        <LogoMark className="h-7 w-7 rounded-lg" />
        <p className="font-display text-xl font-semibold text-paper">
          Mis Finanzas
        </p>
      </header>

      <main className="flex-1 px-5 pb-28 pt-2">{children}</main>

      <BottomNav
        hogar={hogar}
        categorias={categorias}
        hoy={hoyArgentina()}
        sugerencias={sugerencias}
      />
    </div>
  );
}

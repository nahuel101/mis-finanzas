import BottomNav from "@/components/BottomNav";
import Actualizar from "@/components/compartido/Actualizar";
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
      <Actualizar />

      <main
        className="flex-1 px-4 pb-28"
        // El margen se suma al área segura: iOS desenfoca un tramo por
        // debajo de la barra de estado y el título quedaba ahí adentro.
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 1.75rem)" }}
      >
        {children}
      </main>

      <BottomNav
        hogar={hogar}
        categorias={categorias}
        hoy={hoyArgentina()}
        sugerencias={sugerencias}
      />
    </div>
  );
}

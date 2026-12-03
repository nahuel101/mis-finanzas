import { obtenerCategorias } from "@/lib/actions/categorias";
import { obtenerHogar } from "@/lib/compartido/datos";
import LogoutButton from "@/components/LogoutButton";
import AgregarCuentaForm from "@/components/AgregarCuentaForm";
import CategoriasManager from "@/components/CategoriasManager";
import FormNombre from "@/components/compartido/FormNombre";

export default async function CuentaPage() {
  const hogar = await obtenerHogar();
  if (!hogar) return null;
  const categorias = await obtenerCategorias();
  const { yo, otro } = hogar;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-semibold text-paper">Cuentas</h1>

      <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
        <p className="text-xs uppercase tracking-wide text-mist">Vos</p>
        <p className="font-mono-num text-sm text-paper">{yo.email}</p>
        <FormNombre nombre={yo.nombre} />
        <div>
          <LogoutButton />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-surface p-4">
        <p className="mb-2 text-xs uppercase tracking-wide text-mist">
          Tu pareja
        </p>
        {otro ? (
          <>
            <p className="text-sm text-paper">{otro.nombre}</p>
            <p className="font-mono-num text-xs text-mist">{otro.email}</p>
          </>
        ) : (
          <>
            <p className="mb-4 text-xs text-mist">
              Van a compartir los gastos. Tus ingresos, inversiones y notas
              siguen siendo privados. Que escriba su propio email y contraseña.
            </p>
            <AgregarCuentaForm />
          </>
        )}
      </section>

      <CategoriasManager categoriasIngreso={categorias.ingreso} />
    </div>
  );
}

import CategoriasCompartidas from "@/components/compartido/CategoriasCompartidas";
import {
  obtenerCategoriasCompartidas,
  obtenerRecurrentes,
} from "@/lib/compartido/datos";

export default async function CategoriasPage() {
  const [categorias, recurrentes] = await Promise.all([
    obtenerCategoriasCompartidas(),
    obtenerRecurrentes(),
  ]);
  return (
    <CategoriasCompartidas categorias={categorias} recurrentes={recurrentes} />
  );
}

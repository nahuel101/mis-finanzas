import TicketsClient from "@/components/super/TicketsClient";
import { hoyArgentina } from "@/lib/compartido/fechas";
import { obtenerTickets } from "@/lib/super/datos";

// Leer un ticket largo puede tardar.
export const maxDuration = 60;

export default async function TicketsPage() {
  return <TicketsClient tickets={await obtenerTickets()} hoy={hoyArgentina()} />;
}

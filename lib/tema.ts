import { cookies } from "next/headers";

export type Tema = "oscuro" | "claro";

export const COOKIE_TEMA = "tema";

/** Fondo de cada tema: tiñe la barra del sistema. */
export const FONDO: Record<Tema, string> = {
  oscuro: "#000000",
  claro: "#ffffff",
};

/** Preferencia guardada en este dispositivo. Por defecto, oscuro. */
export async function obtenerTema(): Promise<Tema> {
  const guardado = (await cookies()).get(COOKIE_TEMA)?.value;
  return guardado === "claro" ? "claro" : "oscuro";
}

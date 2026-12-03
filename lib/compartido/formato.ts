import type { Moneda } from "@/lib/types";

const pesos = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 });
const dolares = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });

export function plata(monto: number, moneda: Moneda = "ARS"): string {
  const signo = monto < 0 ? "-" : "";
  const v = Math.abs(monto);
  return moneda === "ARS"
    ? `${signo}$ ${pesos.format(v)}`
    : `${signo}US$ ${dolares.format(v)}`;
}

/** Forma corta para ejes y etiquetas chicas: $ 4,4 M · $ 716 mil */
export function plataCorta(monto: number): string {
  if (monto >= 1e6) {
    return `$ ${(monto / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 1 })} M`;
  }
  if (monto >= 1e3) return `$ ${pesos.format(monto / 1e3)} mil`;
  return `$ ${pesos.format(monto)}`;
}

export function fechaCorta(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12))
    .toLocaleDateString("es-AR", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
    .replace(".", "");
}

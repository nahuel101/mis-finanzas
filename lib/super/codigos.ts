/** Código de barras comercial válido (EAN-8, UPC o EAN-13). */
export function esEan(codigo: string): boolean {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(codigo)) return false;
  // Los que empiezan con 2 son internos de cada cadena (peso variable).
  if (codigo.length === 13 && codigo.startsWith("2")) return false;
  const digitos = [...codigo].map(Number);
  const control = digitos.pop()!;
  const suma = digitos
    .reverse()
    .reduce((t, d, i) => t + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === control;
}

export const esCodigoInterno = (codigo: string) => /^2\d{12}$/.test(codigo);

/** Devuelve la fecha solo si es real; si no, vacío para que se complete a mano. */
export function normalizarFecha(texto: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return "";
  const d = new Date(`${texto}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === texto
    ? texto
    : "";
}

export const normalizarTexto = (t: string) =>
  t
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

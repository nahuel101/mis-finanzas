"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { obtenerHogar } from "@/lib/compartido/datos";

export interface EstadoFormUsuario {
  error: string | null;
  ok?: boolean;
}

/** Cuántas cuentas existen. Se usa para decidir si /setup sigue habilitado. */
export async function contarUsuarios(): Promise<number> {
  const rows = await sql`select count(*)::int as total from users`;
  return (rows[0] as { total: number }).total;
}

/**
 * Crea la primera cuenta de la app. Solo funciona si todavía no existe
 * ningún usuario (lo verifica de nuevo acá, por las dudas, aunque la
 * página /setup ya hace su propio chequeo antes de mostrarse).
 */
export async function crearPrimerUsuario(
  _prevState: EstadoFormUsuario,
  formData: FormData
): Promise<EstadoFormUsuario> {
  const total = await contarUsuarios();
  if (total > 0) {
    return { error: "Ya existe una cuenta. Andá a /login." };
  }
  return crearUsuarioInterno(formData);
}

/**
 * Crea la cuenta de la pareja. Requiere estar logueado como miembro y
 * solo admite dos cuentas, porque ambas comparten los gastos.
 */
export async function crearUsuario(
  _prevState: EstadoFormUsuario,
  formData: FormData
): Promise<EstadoFormUsuario> {
  const hogar = await obtenerHogar();
  if (!hogar) {
    return { error: "Tenés que iniciar sesión para agregar una cuenta." };
  }
  if (hogar.miembros.length >= 2) {
    return { error: "Ya están creadas las dos cuentas." };
  }
  return crearUsuarioInterno(formData);
}

async function crearUsuarioInterno(
  formData: FormData
): Promise<EstadoFormUsuario> {
  const email = (formData.get("email") as string)?.toLowerCase().trim();
  const password = formData.get("password") as string;
  const nombre = String(formData.get("nombre") ?? "").trim().slice(0, 30) || null;

  if (!email || !email.includes("@")) {
    return { error: "Ingresá un email válido." };
  }
  if (!password || password.length < 6) {
    return { error: "La contraseña debe tener al menos 6 caracteres." };
  }

  const existente = await sql`select id from users where email = ${email}`;
  if (existente.length > 0) {
    return { error: "Ya existe una cuenta con ese email." };
  }

  const hash = await bcrypt.hash(password, 10);
  await sql`
    insert into users (email, password_hash, nombre)
    values (${email}, ${hash}, ${nombre})
  `;

  revalidatePath("/", "layout");
  return { error: null, ok: true };
}

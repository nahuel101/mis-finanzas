// Lee las promos de Santander desde esta computadora y las guarda en la base.
// Hace falta porque el banco no les responde a los servidores de Vercel.
// Uso: npm run promos
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

const sql = neon(process.env.DATABASE_URL);
const ids = JSON.parse(
  readFileSync(new URL("../lib/super/santander.json", import.meta.url), "utf8")
);

const res = await Promise.allSettled(
  Object.entries(ids).map(async ([s, id]) => {
    const r = await fetch(`https://www.santander.com.ar/bff-benefits/brands/${id}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(12_000),
    });
    if (!r.ok) throw new Error(`respondió ${r.status}`);
    const dato = await r.json();
    if (!Array.isArray(dato.items)) throw new Error("respuesta inesperada");
    await sql`
      insert into super_precios (super, codigo, dato, consultado_en)
      values (${s}, 'santander', ${JSON.stringify(dato)}::jsonb, now())
      on conflict (super, codigo) do update
        set dato = excluded.dato, consultado_en = excluded.consultado_en
    `;
    return dato.items.length;
  })
);
Object.keys(ids).forEach((s, i) => {
  const r = res[i];
  console.log(r.status === "fulfilled" ? `✓ ${s}: ${r.value} promos` : `✗ ${s}: ${r.reason.message}`);
});
if (res.some((r) => r.status === "rejected")) process.exitCode = 1;

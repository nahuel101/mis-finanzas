-- ============================================================
-- Esquema de "Mis Finanzas" para Neon Postgres
-- Corré esto una sola vez desde Vercel:
-- Dashboard del proyecto → Storage → tu base → pestaña "Query"
-- → pegar todo → Run.
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- Usuarios (cuentas de la app) ----------------------
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);

-- ---------- Transacciones (ingresos y gastos) ------------------
create table if not exists transacciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  tipo text not null check (tipo in ('ingreso', 'gasto')),
  monto numeric(14, 2) not null check (monto > 0),
  moneda text not null check (moneda in ('ARS', 'USD')),
  categoria text not null,
  descripcion text,
  fecha date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists transacciones_user_fecha_idx
  on transacciones (user_id, fecha desc);

-- ---------- Inversiones (acciones, CEDEARs, cripto, bonos) ------
create table if not exists inversiones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  tipo text not null check (tipo in ('cedear', 'accion', 'cripto', 'bono', 'otro')),
  ticker text not null,
  nombre text,
  cantidad numeric(18, 8) not null check (cantidad > 0),
  precio_compra numeric(14, 4) not null check (precio_compra >= 0),
  moneda_compra text not null check (moneda_compra in ('ARS', 'USD')),
  coingecko_id text,
  fecha_compra date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists inversiones_user_idx
  on inversiones (user_id);

-- ---------- Categorías (personalizables por usuario) -------------
create table if not exists categorias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  tipo text not null check (tipo in ('ingreso', 'gasto')),
  nombre text not null,
  orden int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, tipo, nombre)
);

create index if not exists categorias_user_tipo_idx
  on categorias (user_id, tipo, orden);

-- ---------- Notas (apuntes libres por usuario) -------------------
create table if not exists notas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users (id) on delete cascade,
  contenido text not null,
  created_at timestamptz not null default now()
);

create index if not exists notas_user_idx
  on notas (user_id, created_at desc);

-- Nota de seguridad: esta base no usa Row Level Security (eso es
-- una característica propia de Supabase). En su lugar, TODA consulta
-- de la app pasa por Server Actions que agregan "where user_id = ..."
-- usando el id del usuario logueado (ver lib/actions/*.ts). Ningún
-- dato llega al navegador sin pasar antes por ese filtro.

-- ============================================================
-- Gastos compartidos entre dos personas. Es aditiva: no modifica
-- ni borra datos existentes y se puede correr más de una vez.
-- ============================================================

alter table users add column if not exists nombre text;

create table if not exists categorias_compartidas (
  id uuid primary key default gen_random_uuid(),
  nombre text unique not null,
  icono text not null default '📌',
  orden int not null default 0,
  -- false: no cuenta como gasto en los gráficos (ej. préstamos)
  es_gasto boolean not null default true
);

insert into categorias_compartidas (nombre, icono, orden, es_gasto) values
  ('Alquiler', '🔑', 1, true),
  ('Expensas', '🏢', 2, true),
  ('Supermercado y comida', '🛒', 3, true),
  ('Servicios', '💡', 4, true),
  ('Casa y equipamiento', '🛋️', 5, true),
  ('Jardín y pileta', '🌿', 6, true),
  ('Limpieza', '🧽', 7, true),
  ('Planes', '🥂', 8, true),
  ('Viajes', '✈️', 9, true),
  ('Regalos y cumpleaños', '🎁', 10, true),
  ('Mudanza', '📦', 11, true),
  ('Préstamos', '🤝', 12, false),
  ('Otros', '📌', 13, true)
on conflict (nombre) do nothing;

-- Gastos que se repiten todos los meses (ej. alquiler)
create table if not exists recurrentes (
  id uuid primary key default gen_random_uuid(),
  descripcion text not null,
  categoria_id uuid not null references categorias_compartidas (id),
  monto numeric(14, 2) not null check (monto > 0),
  moneda text not null check (moneda in ('ARS', 'USD')),
  dia int not null default 1 check (dia between 1 and 28),
  desde date not null default current_date,
  activo boolean not null default true
);

-- Gastos y pagos entre las dos personas
create table if not exists movimientos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'gasto' check (tipo in ('gasto', 'pago')),
  fecha date not null,
  descripcion text not null,
  categoria_id uuid references categorias_compartidas (id),
  monto numeric(14, 2) not null check (monto > 0),
  moneda text not null check (moneda in ('ARS', 'USD')),
  -- null: cada persona pagó su mitad por su cuenta (no mueve el saldo)
  pagado_por uuid references users (id) on delete restrict,
  -- cuánto de este movimiento le debe la otra persona a quien pagó
  parte_otro numeric(14, 2) not null default 0,
  -- pesos por dólar (MEP) en la fecha del movimiento
  cotizacion numeric(14, 4),
  recurrente_id uuid references recurrentes (id) on delete set null,
  periodo date,
  origen text not null default 'app',
  creado_por uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (parte_otro >= 0 and parte_otro <= monto),
  check (pagado_por is not null or parte_otro = 0),
  check (tipo = 'pago' or categoria_id is not null),
  check (tipo = 'gasto' or pagado_por is not null)
);

create index if not exists movimientos_fecha_idx
  on movimientos (fecha desc, created_at desc);

create unique index if not exists movimientos_recurrente_periodo_idx
  on movimientos (recurrente_id, periodo)
  where recurrente_id is not null;

-- ============================================================
-- Comparador de supermercados (compartido entre las dos personas).
-- Es aditiva: no modifica ni borra datos existentes y se puede
-- correr más de una vez.
-- ============================================================

create table if not exists super_productos (
  id uuid primary key default gen_random_uuid(),
  ean text unique not null,
  nombre text not null,
  marca text,
  imagen text,
  created_at timestamptz not null default now()
);

-- Con qué código se vende un producto en un súper cuando no es el mismo
-- código de barras (fruta, fiambre o una marca equivalente).
create table if not exists super_equivalencias (
  producto_id uuid not null references super_productos (id) on delete cascade,
  super text not null,
  codigo text not null,
  nombre text not null,
  primary key (producto_id, super)
);

-- Último precio consultado. "dato" en null: ese súper no lo vende.
create table if not exists super_precios (
  super text not null,
  codigo text not null,
  dato jsonb,
  consultado_en timestamptz not null default now(),
  primary key (super, codigo)
);

create table if not exists super_carrito (
  producto_id uuid primary key references super_productos (id) on delete cascade,
  cantidad numeric(10, 3) not null check (cantidad > 0),
  created_at timestamptz not null default now()
);

create table if not exists super_tickets (
  id uuid primary key default gen_random_uuid(),
  super text not null,
  fecha date not null,
  total numeric(14, 2) not null check (total >= 0),
  medio_pago text,
  creado_por uuid references users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists super_tickets_fecha_idx on super_tickets (fecha desc);

create table if not exists super_ticket_items (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references super_tickets (id) on delete cascade,
  orden int not null default 0,
  descripcion text not null,
  cantidad numeric(10, 3) not null check (cantidad > 0),
  importe numeric(14, 2) not null,
  producto_id uuid references super_productos (id) on delete set null
);

create index if not exists super_ticket_items_ticket_idx on super_ticket_items (ticket_id);
create index if not exists super_ticket_items_producto_idx on super_ticket_items (producto_id);

-- Medios de pago que tiene cada persona.
create table if not exists super_medios (
  user_id uuid not null references users (id) on delete cascade,
  medio text not null,
  primary key (user_id, medio)
);

-- Súper que cada persona no quiere comparar. Sin filas: se comparan todos.
create table if not exists super_excluidos (
  user_id uuid not null references users (id) on delete cascade,
  super text not null,
  primary key (user_id, super)
);

-- Promociones cargadas a mano (las oficiales se leen en vivo).
create table if not exists super_promos (
  id uuid primary key default gen_random_uuid(),
  super text not null,
  nombre text not null,
  medio text not null,
  porcentaje numeric(5, 2) not null check (porcentaje > 0 and porcentaje <= 100),
  dias int[] not null default '{}',
  desde date not null,
  hasta date not null,
  tope numeric(14, 2) check (tope > 0),
  tope_mensual boolean not null default true,
  minimo numeric(14, 2) not null default 0,
  creado_por uuid references users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Cuánto del tope mensual de una promo ya usó cada persona.
create table if not exists super_topes_usados (
  user_id uuid not null references users (id) on delete cascade,
  promo text not null,
  mes text not null,
  monto numeric(14, 2) not null check (monto >= 0),
  primary key (user_id, promo, mes)
);

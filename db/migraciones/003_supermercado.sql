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

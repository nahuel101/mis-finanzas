-- Es aditiva: no modifica ni borra datos existentes y se puede
-- correr más de una vez.

-- Súper que cada persona no quiere comparar. Sin filas: se comparan todos.
create table if not exists super_excluidos (
  user_id uuid not null references users (id) on delete cascade,
  super text not null,
  primary key (user_id, super)
);

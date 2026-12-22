-- Ejecutar este script en el SQL Editor de Supabase
-- Agrega la columna `stock` a la tabla `productos`
-- Se usa default 10 para que los productos ya cargados no queden "Sin stock" de golpe;
-- luego podés ajustar cada cantidad desde /admin.

alter table public.productos
    add column if not exists stock integer not null default 10
    check (stock >= 0);

create index if not exists idx_productos_stock on public.productos (stock);

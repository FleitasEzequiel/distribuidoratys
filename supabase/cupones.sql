-- Ejecutar este script en el SQL Editor de Supabase
-- Crea la tabla `cupones` para administrar códigos de descuento desde /admin

create table if not exists public.cupones (
    id bigint generated always as identity primary key,
    created_at timestamptz not null default now(),
    codigo text not null unique,
    tipo text not null default 'percentage'
        check (tipo in ('percentage', 'fixed')),
    valor numeric(12, 2) not null check (valor > 0),
    descripcion text,
    minimo_compra numeric(12, 2) default 0,
    activo boolean not null default true,
    fecha_expiracion timestamptz
);

create index if not exists idx_cupones_codigo on public.cupones (upper(codigo));

-- Row Level Security (RLS)
alter table public.cupones enable row level security;

-- Políticas iniciales (cuando se agregue login a /admin, restringir INSERT/UPDATE/DELETE a authenticated)
drop policy if exists "Permitir leer cupones" on public.cupones;
create policy "Permitir leer cupones"
    on public.cupones
    for select
    to anon, authenticated
    using (true);

drop policy if exists "Permitir gestionar cupones" on public.cupones;
create policy "Permitir gestionar cupones"
    on public.cupones
    for all
    to anon, authenticated
    using (true)
    with check (true);

-- Cupones iniciales de ejemplo (opcional, no pisa si ya existen)
insert into public.cupones (codigo, tipo, valor, descripcion, minimo_compra, activo)
values
    ('BIENVENIDA10', 'percentage', 10, '10% de descuento en tu pedido', 0, true),
    ('TYS15', 'percentage', 15, '15% de descuento', 0, true),
    ('DESCUENTO5000', 'fixed', 5000, '$5.000 de descuento en compras desde $30.000', 30000, true)
on conflict (codigo) do nothing;

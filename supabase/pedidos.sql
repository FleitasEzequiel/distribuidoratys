-- Ejecutar este script en el SQL Editor de Supabase
-- Crea las tablas `pedidos` y `pedido_items` para almacenar los pedidos de la tienda

create table if not exists public.pedidos (
    id bigint generated always as identity primary key,
    created_at timestamptz not null default now(),
    estado text not null default 'Pendiente'
        check (estado in ('Pendiente', 'Armado', 'Enviado')),

    -- Datos del cliente
    cliente_nombre text not null,
    cliente_apellido text,
    cliente_documento text,
    cliente_telefono text not null,
    cliente_cuenta text,

    -- Entrega
    metodo_entrega text not null default 'delivery',
    direccion text,
    localidad text,
    provincia text,
    codigo_postal text,
    transporte text,
    notas text,

    -- Totales y cupón
    cupon_codigo text,
    subtotal numeric(12, 2) not null default 0,
    descuento numeric(12, 2) not null default 0,
    total numeric(12, 2) not null default 0
);

create table if not exists public.pedido_items (
    id bigint generated always as identity primary key,
    pedido_id bigint not null references public.pedidos(id) on delete cascade,
    producto_id bigint references public.productos(id) on delete set null,
    producto_nombre text not null,
    precio_unitario numeric(12, 2) not null,
    cantidad integer not null check (cantidad > 0),
    subtotal numeric(12, 2) not null,
    nota text
);

create index if not exists idx_pedidos_created_at on public.pedidos (created_at desc);
create index if not exists idx_pedidos_estado on public.pedidos (estado);
create index if not exists idx_pedido_items_pedido_id on public.pedido_items (pedido_id);

-- Row Level Security (RLS)
alter table public.pedidos enable row level security;
alter table public.pedido_items enable row level security;

-- Políticas iniciales para que la tienda pueda crear pedidos y devolver el ID generado.
-- Cuando se agregue login al panel /admin, conviene restringir SELECT y UPDATE solo a usuarios autenticados.
drop policy if exists "Permitir insertar pedidos desde la tienda" on public.pedidos;
create policy "Permitir insertar pedidos desde la tienda"
    on public.pedidos
    for insert
    to anon, authenticated
    with check (true);

drop policy if exists "Permitir leer pedidos" on public.pedidos;
create policy "Permitir leer pedidos"
    on public.pedidos
    for select
    to anon, authenticated
    using (true);

drop policy if exists "Permitir actualizar estado de pedidos" on public.pedidos;
create policy "Permitir actualizar estado de pedidos"
    on public.pedidos
    for update
    to anon, authenticated
    using (true)
    with check (true);

drop policy if exists "Permitir insertar items de pedido desde la tienda" on public.pedido_items;
create policy "Permitir insertar items de pedido desde la tienda"
    on public.pedido_items
    for insert
    to anon, authenticated
    with check (true);

drop policy if exists "Permitir leer items de pedido" on public.pedido_items;
create policy "Permitir leer items de pedido"
    on public.pedido_items
    for select
    to anon, authenticated
    using (true);

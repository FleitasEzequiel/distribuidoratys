import { createClient } from '@/lib/supabase/client';
import { OrderRecord, OrderStatus } from '@/lib/orders';

export interface GetOrdersResult {
    data: OrderRecord[];
    count: number;
    totalPages: number;
    statusCounts: {
        all: number;
        Pendiente: number;
        Armado: number;
        Enviado: number;
    };
    missingTable?: boolean;
    errorMessage?: string;
}

const VALID_STATUSES: OrderStatus[] = ['Pendiente', 'Armado', 'Enviado'];

export async function getOrders(
    status?: string,
    page: number = 1,
    searchTerm?: string
): Promise<GetOrdersResult> {
    const emptyCounts = { all: 0, Pendiente: 0, Armado: 0, Enviado: 0 };

    try {
        const supabase = await createClient();
        const pageSize = 15;
        const safePage = Math.max(1, page);
        const from = (safePage - 1) * pageSize;
        const to = from + pageSize - 1;

        let query = supabase
            .from('pedidos')
            .select(
                `
                id,
                created_at,
                estado,
                cliente_nombre,
                cliente_apellido,
                cliente_documento,
                cliente_telefono,
                cliente_cuenta,
                metodo_entrega,
                direccion,
                localidad,
                provincia,
                codigo_postal,
                transporte,
                notas,
                cupon_codigo,
                subtotal,
                descuento,
                total,
                pedido_items (
                    id,
                    pedido_id,
                    producto_id,
                    producto_nombre,
                    precio_unitario,
                    cantidad,
                    subtotal,
                    nota
                )
            `,
                { count: 'exact' }
            )
            .order('created_at', { ascending: false });

        if (status && VALID_STATUSES.includes(status as OrderStatus)) {
            query = query.eq('estado', status);
        }

        const trimmedSearch = searchTerm?.trim() || '';
        if (trimmedSearch) {
            const numericId = Number(trimmedSearch.replace(/^#/, ''));
            if (!isNaN(numericId) && Number.isInteger(numericId) && numericId > 0) {
                query = query.or(
                    `id.eq.${numericId},cliente_telefono.ilike.%${trimmedSearch}%,cliente_documento.ilike.%${trimmedSearch}%`
                );
            } else {
                query = query.or(
                    `cliente_nombre.ilike.%${trimmedSearch}%,cliente_apellido.ilike.%${trimmedSearch}%,cliente_telefono.ilike.%${trimmedSearch}%,cliente_documento.ilike.%${trimmedSearch}%`
                );
            }
        }

        const [{ data, error, count }, { data: allStatuses, error: countsError }] = await Promise.all([
            query.range(from, to),
            supabase.from('pedidos').select('estado'),
        ]);

        if (error) {
            const missingTable = error.code === '42P01' || error.code === 'PGRST205';
            return {
                data: [],
                count: 0,
                totalPages: 1,
                statusCounts: emptyCounts,
                missingTable,
                errorMessage: error.message,
            };
        }

        const statusCounts = { ...emptyCounts };
        if (!countsError && allStatuses) {
            statusCounts.all = allStatuses.length;
            for (const row of allStatuses) {
                if (row.estado === 'Pendiente') statusCounts.Pendiente += 1;
                else if (row.estado === 'Armado') statusCounts.Armado += 1;
                else if (row.estado === 'Enviado') statusCounts.Enviado += 1;
            }
        }

        const normalizedOrders: OrderRecord[] = (data || []).map((row: any) => ({
            ...row,
            subtotal: Number(row.subtotal) || 0,
            descuento: Number(row.descuento) || 0,
            total: Number(row.total) || 0,
            pedido_items: (row.pedido_items || []).map((item: any) => ({
                ...item,
                precio_unitario: Number(item.precio_unitario) || 0,
                cantidad: Number(item.cantidad) || 0,
                subtotal: Number(item.subtotal) || 0,
            })),
        }));

        return {
            data: normalizedOrders,
            count: count || 0,
            totalPages: Math.max(1, Math.ceil((count || 0) / pageSize)),
            statusCounts,
        };
    } catch (err: any) {
        console.error('Error al cargar pedidos:', err);
        return {
            data: [],
            count: 0,
            totalPages: 1,
            statusCounts: emptyCounts,
            errorMessage: err?.message || 'Error al cargar pedidos.',
        };
    }
}

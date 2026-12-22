import { createClient } from '@/lib/supabase/client';

export interface CouponRecord {
    id: number;
    created_at: string;
    codigo: string;
    tipo: 'percentage' | 'fixed';
    valor: number;
    descripcion: string | null;
    minimo_compra: number;
    activo: boolean;
    fecha_expiracion: string | null;
}

export interface GetCouponsResult {
    data: CouponRecord[];
    missingTable?: boolean;
    errorMessage?: string;
}

export async function getCoupons(): Promise<GetCouponsResult> {
    try {
        const supabase = await createClient();
        const { data, error } = await supabase
            .from('cupones')
            .select('id, created_at, codigo, tipo, valor, descripcion, minimo_compra, activo, fecha_expiracion')
            .order('created_at', { ascending: false });

        if (error) {
            const missingTable = error.code === '42P01' || error.code === 'PGRST205';
            return {
                data: [],
                missingTable,
                errorMessage: error.message,
            };
        }

        const normalized: CouponRecord[] = (data || []).map((row: any) => ({
            id: Number(row.id),
            created_at: row.created_at,
            codigo: String(row.codigo).toUpperCase(),
            tipo: row.tipo === 'fixed' || row.tipo === 'fijo' ? 'fixed' : 'percentage',
            valor: Number(row.valor) || 0,
            descripcion: row.descripcion || null,
            minimo_compra: Number(row.minimo_compra) || 0,
            activo: row.activo !== false,
            fecha_expiracion: row.fecha_expiracion || null,
        }));

        return { data: normalized };
    } catch (err: any) {
        console.error('Error al cargar cupones:', err);
        return {
            data: [],
            errorMessage: err?.message || 'Error al cargar los cupones.',
        };
    }
}

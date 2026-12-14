export interface Coupon {
    code: string;
    type: 'percentage' | 'fixed';
    value: number;
    description?: string;
    minPurchase?: number;
    active?: boolean;
    expiresAt?: string | null;
}

/**
 * Cupones de respaldo locales (se usan si todavía no existe la tabla `cupones` en Supabase).
 * Podés editar, agregar o quitar códigos aquí mientras se configura la tabla en BD.
 */
export const DEFAULT_COUPONS: Coupon[] = [
    {
        code: 'BIENVENIDA10',
        type: 'percentage',
        value: 10,
        description: '10% de descuento en tu pedido',
        active: true,
    },
    {
        code: 'TYS15',
        type: 'percentage',
        value: 15,
        description: '15% de descuento',
        active: true,
    },
    {
        code: 'DESCUENTO5000',
        type: 'fixed',
        value: 5000,
        description: '$5.000 de descuento en compras desde $30.000',
        minPurchase: 30000,
        active: true,
    },
];

export function calculateDiscount(coupon: Coupon | null, subtotal: number): number {
    if (!coupon || subtotal <= 0) return 0;
    if (coupon.minPurchase && subtotal < coupon.minPurchase) return 0;

    if (coupon.type === 'percentage') {
        const pct = Math.min(Math.max(coupon.value, 0), 100);
        return Math.round(subtotal * (pct / 100));
    }

    return Math.min(Math.max(coupon.value, 0), subtotal);
}

export function formatCouponBenefit(coupon: Coupon): string {
    if (coupon.type === 'percentage') {
        return `${coupon.value}% OFF`;
    }
    return `$${coupon.value.toLocaleString('es-AR')} OFF`;
}

'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/client';
import { Coupon, DEFAULT_COUPONS, calculateDiscount } from '@/lib/coupons';
import { CreateOrderInput, CreateOrderResult, OrderStatus } from '@/lib/orders';
import { isAuthenticated } from '@/lib/auth';

export interface ValidateCouponResult {
    valid: boolean;
    coupon?: Coupon;
    message: string;
}

function checkCouponRules(coupon: Coupon, subtotal: number): ValidateCouponResult {
    if (coupon.active === false) {
        return { valid: false, message: 'Este cupón ya no se encuentra activo.' };
    }

    if (coupon.expiresAt) {
        const expDate = new Date(coupon.expiresAt);
        if (!isNaN(expDate.getTime()) && expDate.getTime() < Date.now()) {
            return { valid: false, message: 'Este cupón ha expirado.' };
        }
    }

    if (coupon.minPurchase && subtotal < coupon.minPurchase) {
        return {
            valid: false,
            message: `Este cupón requiere una compra mínima de $${coupon.minPurchase.toLocaleString('es-AR')}.`,
        };
    }

    return {
        valid: true,
        coupon,
        message: coupon.description || '¡Cupón aplicado con éxito!',
    };
}

export async function validateCouponCode(rawCode: string, subtotal: number): Promise<ValidateCouponResult> {
    const normalizedCode = rawCode.trim().toUpperCase();

    if (!normalizedCode) {
        return { valid: false, message: 'Ingresá un código de descuento.' };
    }

    // 1. Intentar validar contra la tabla `cupones` en Supabase si está creada
    try {
        if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
            const supabase = await createClient();
            const { data, error } = await supabase
                .from('cupones')
                .select('codigo, tipo, valor, descripcion, minimo_compra, activo, fecha_expiracion')
                .ilike('codigo', normalizedCode)
                .maybeSingle();

            if (!error) {
                if (!data) {
                    return { valid: false, message: 'El código ingresado no es válido.' };
                }

                const mappedCoupon: Coupon = {
                    code: String(data.codigo).toUpperCase(),
                    type: data.tipo === 'fixed' || data.tipo === 'fijo' ? 'fixed' : 'percentage',
                    value: Number(data.valor) || 0,
                    description: data.descripcion || undefined,
                    minPurchase: data.minimo_compra ? Number(data.minimo_compra) : undefined,
                    active: data.activo !== false,
                    expiresAt: data.fecha_expiracion || null,
                };

                return checkCouponRules(mappedCoupon, subtotal);
            }
            // Si el error es que la tabla no existe aún, seguimos al fallback local
        }
    } catch {
        // Fallback silencioso a cupones locales si Supabase no tiene la tabla configurada
    }

    // 2. Fallback a los cupones configurados localmente en lib/coupons.ts
    const localCoupon = DEFAULT_COUPONS.find((c) => c.code.toUpperCase() === normalizedCode);

    if (!localCoupon) {
        return { valid: false, message: 'El código ingresado no es válido.' };
    }

    return checkCouponRules(localCoupon, subtotal);
}

export async function crearPedido(input: CreateOrderInput): Promise<CreateOrderResult> {
    try {
        const allowed = await isAuthenticated('shop');
        if (!allowed) {
            return { success: false, message: 'Sesión expirada. Ingresá nuevamente la contraseña de la tienda.' };
        }

        if (!input.items || input.items.length === 0) {
            return { success: false, message: 'El carrito está vacío.' };
        }

        const firstName = input.customer.firstName?.trim() || '';
        const lastName = input.customer.lastName?.trim() || '';
        const phone = input.customer.phone?.trim() || '';
        const address = input.customer.address?.trim() || '';

        if (!firstName) {
            return { success: false, message: 'Ingresá tu nombre para registrar el pedido.' };
        }

        if (!phone) {
            return { success: false, message: 'Ingresá un teléfono de contacto.' };
        }

        if (input.deliveryMethod === 'delivery' && !address) {
            return { success: false, message: 'Ingresá la dirección de envío.' };
        }

        const subtotal = input.items.reduce(
            (acc, item) => acc + Number(item.price) * Math.max(1, Number(item.quantity)),
            0
        );

        let discountAmount = 0;
        let appliedCouponCode: string | null = null;

        if (input.couponCode && input.couponCode.trim()) {
            const couponResult = await validateCouponCode(input.couponCode, subtotal);
            if (couponResult.valid && couponResult.coupon) {
                discountAmount = calculateDiscount(couponResult.coupon, subtotal);
                if (discountAmount > 0) {
                    appliedCouponCode = couponResult.coupon.code;
                }
            }
        }

        const total = Math.max(0, subtotal - discountAmount);

        const supabase = await createClient();

        const { data: pedido, error: pedidoError } = await supabase
            .from('pedidos')
            .insert([
                {
                    estado: 'Pendiente',
                    cliente_nombre: firstName,
                    cliente_apellido: lastName || null,
                    cliente_documento: input.customer.document?.trim() || null,
                    cliente_telefono: phone,
                    cliente_cuenta: input.customer.accountNumber?.trim() || null,
                    metodo_entrega: input.deliveryMethod,
                    direccion: input.deliveryMethod === 'pickup' ? null : address || null,
                    localidad: input.customer.city?.trim() || null,
                    provincia: input.customer.province?.trim() || null,
                    codigo_postal: input.customer.postalCode?.trim() || null,
                    transporte: input.customer.transport?.trim() || null,
                    notas: input.customer.notes?.trim() || null,
                    cupon_codigo: appliedCouponCode,
                    subtotal,
                    descuento: discountAmount,
                    total,
                },
            ])
            .select('id, created_at, estado')
            .single();

        if (pedidoError || !pedido) {
            console.error('Error al insertar pedido:', pedidoError);
            const missingTable =
                pedidoError?.code === '42P01' || pedidoError?.code === 'PGRST205';
            return {
                success: false,
                message: missingTable
                    ? 'Falta crear la tabla `pedidos` en Supabase (ejecutá supabase/pedidos.sql).'
                    : pedidoError?.message || 'No se pudo guardar el pedido en la base de datos.',
            };
        }

        const itemsToInsert = input.items.map((item) => {
            const qty = Math.max(1, Number(item.quantity));
            const unitPrice = Number(item.price);
            return {
                pedido_id: pedido.id,
                producto_id: item.id || null,
                producto_nombre: item.title,
                precio_unitario: unitPrice,
                cantidad: qty,
                subtotal: unitPrice * qty,
                nota: item.note?.trim() || null,
            };
        });

        const { error: itemsError } = await supabase
            .from('pedido_items')
            .insert(itemsToInsert);

        if (itemsError) {
            console.error('Error al insertar items del pedido:', itemsError);
            // Rollback del pedido huérfano si fallan los ítems
            await supabase.from('pedidos').delete().eq('id', pedido.id);
            return {
                success: false,
                message: itemsError.message || 'No se pudieron guardar los productos del pedido.',
            };
        }

        revalidatePath('/admin');

        return {
            success: true,
            orderId: pedido.id,
            createdAt: pedido.created_at,
            estado: (pedido.estado as OrderStatus) || 'Pendiente',
            subtotal,
            discountAmount,
            total,
        };
    } catch (error: any) {
        console.error('Error inesperado en crearPedido:', error);
        return {
            success: false,
            message: error?.message || 'Error de conexión al guardar el pedido.',
        };
    }
}

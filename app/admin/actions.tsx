'use server'

import { revalidatePath, updateTag } from 'next/cache';
import { createClient } from '@/lib/supabase/client';
import { OrderStatus } from '@/lib/orders';
import { isAuthenticated } from '@/lib/auth';

const supabase = await createClient();

async function ensureAdminAuth(): Promise<{ success: false; message: string } | null> {
    const allowed = await isAuthenticated('admin');
    if (!allowed) {
        return { success: false, message: 'Sesión de administrador requerida. Volvé a iniciar sesión.' };
    }
    return null;
}

async function uploadImage(file: File, id: string) {
    const fileExt = file.name.split('.').pop();
    const fileName = `${id}.${fileExt}`;
    const filePath = `${fileName}`;

    const { error: uploadError } = await supabase.storage
        .from('Distribuidora TyS')
        .upload(filePath, file, {
            upsert: true,
            cacheControl: "3600",
            contentType: file.type
        });

    if (uploadError) {
        console.log("hubo un error", uploadError)
        console.error("Error uploading image:", uploadError);
        return null;
    }

    const { data } = supabase.storage
        .from('Distribuidora TyS')
        .getPublicUrl(filePath);

    return data.publicUrl;
}

export async function editarProducto(id: string, formData: FormData) {
    try {
        const authError = await ensureAdminAuth();
        if (authError) return authError;

        const file = formData.get('file') as File | null;
        if (file && file.size > 600 * 1024) {
            return { success: false, message: "La imagen es demasiado grande. El tamaño máximo permitido es 600KB." };
        }

        const rawStock = formData.get('stock');
        const parsedStock =
            rawStock !== null && rawStock !== ''
                ? Math.max(0, Math.floor(Number(rawStock)))
                : null;

        const nuevosDatos: any = {
            nombre: formData.get('nombre'),
            categoria_id: Number(formData.get('categoria')),
            precio: parseFloat(formData.get('precio') as string),
            descripcion: formData.get('descripcion'),
        };

        if (parsedStock !== null && !isNaN(parsedStock)) {
            nuevosDatos.stock = parsedStock;
        }

        if (file && file.size > 0) {
            const imageUrl = await uploadImage(file, id);
            if (imageUrl) {
                // nuevosDatos.imagen = imageUrl;
            } else {
                return { success: false, message: "Hubo un error al procesar la imagen en el servidor." };
            }
        }

        let { error } = await supabase
            .from('productos')
            .update(nuevosDatos)
            .eq('id', id);

        if (error && (error.code === '42703' || error.code === 'PGRST204') && 'stock' in nuevosDatos) {
            const { stock: _ignored, ...withoutStock } = nuevosDatos;
            const retry = await supabase
                .from('productos')
                .update(withoutStock)
                .eq('id', id);
            error = retry.error;
        }

        if (error) return { success: false, message: error.message };

        updateTag('products-tag');
        revalidatePath('/admin');
        return { success: true };
    } catch (error: any) {
        console.error("Error en editarProducto:", error);
        return { success: false, message: error.message || "Error inesperado o fallo de conexión al servidor." };
    }
}

export async function crearProducto(formData: FormData) {
    try {
        const authError = await ensureAdminAuth();
        if (authError) return authError;

        const file = formData.get('file') as File | null;
        if (file && file.size > 600 * 1024) {
            return { success: false, message: "La imagen es demasiado grande. El tamaño máximo permitido es 600KB." };
        }

        const rawStock = formData.get('stock');
        const parsedStock =
            rawStock !== null && rawStock !== ''
                ? Math.max(0, Math.floor(Number(rawStock)))
                : null;

        const initialData: any = {
            nombre: formData.get('nombre'),
            categoria_id: Number(formData.get('categoria')),
            precio: parseFloat(formData.get('precio') as string),
            descripcion: formData.get('descripcion'),
        };

        if (parsedStock !== null && !isNaN(parsedStock)) {
            initialData.stock = parsedStock;
        }

        let { data, error } = await supabase
            .from('productos')
            .insert([initialData])
            .select();

        if (error && (error.code === '42703' || error.code === 'PGRST204') && 'stock' in initialData) {
            const { stock: _ignored, ...withoutStock } = initialData;
            const retry = await supabase
                .from('productos')
                .insert([withoutStock])
                .select();
            data = retry.data;
            error = retry.error;
        }

        if (error || !data) return { success: false, message: error?.message || "Ocurrió un error al registrar el producto." };

        const newProduct = data[0];

        if (file && file.size > 0) {
            const imageUrl = await uploadImage(file, newProduct.id);
            if (imageUrl) {
                await supabase
                    .from('productos')
                    .update({ imagen: imageUrl })
                    .eq('id', newProduct.id);
            } else {
                return { success: false, message: "El producto se creó, pero la imagen falló al subirse." };
            }
        }

        updateTag('products-tag');
        revalidatePath('/admin');
        return { success: true, data: newProduct };
    } catch (error: any) {
        console.error("Error en crearProducto:", error);
        return { success: false, message: error.message || "Error inesperado o fallo de conexión al servidor." };
    }
}

export async function eliminarProducto(id: string) {
    try {
        const authError = await ensureAdminAuth();
        if (authError) return authError;

        const { error } = await supabase
            .from('productos')
            .delete()
            .eq('id', id);

        if (error) return { success: false, message: error.message };
        updateTag('products-tag');
        revalidatePath('/admin');
        return { success: true };
    } catch (error: any) {
        console.error("Error en eliminarProducto:", error);
        return { success: false, message: error.message || "Error inesperado al intentar eliminar el producto." };
    }
}

export async function actualizarStockProducto(id: string | number, nuevoStock: number) {
    try {
        const authError = await ensureAdminAuth();
        if (authError) return authError;

        const safeStock = Math.max(0, Math.floor(Number(nuevoStock)));
        if (isNaN(safeStock)) {
            return { success: false, message: "El stock debe ser un número válido." };
        }

        const { error } = await supabase
            .from('productos')
            .update({ stock: safeStock })
            .eq('id', id);

        if (error) {
            const missingCol = error.code === '42703' || error.code === 'PGRST204';
            return {
                success: false,
                message: missingCol
                    ? "Falta agregar la columna `stock` en Supabase (ejecutá supabase/stock.sql)."
                    : error.message,
            };
        }

        updateTag('products-tag');
        revalidatePath('/admin');
        return { success: true, stock: safeStock };
    } catch (error: any) {
        console.error("Error en actualizarStockProducto:", error);
        return { success: false, message: error.message || "Error inesperado al actualizar el stock." };
    }
}

const VALID_ORDER_STATUSES: OrderStatus[] = ['Pendiente', 'Armado', 'Enviado'];

export async function actualizarEstadoPedido(orderId: number, nuevoEstado: OrderStatus) {
    try {
        const authError = await ensureAdminAuth();
        if (authError) return authError;

        if (!VALID_ORDER_STATUSES.includes(nuevoEstado)) {
            return { success: false, message: "Estado de pedido inválido." };
        }

        const { error } = await supabase
            .from('pedidos')
            .update({ estado: nuevoEstado })
            .eq('id', orderId);

        if (error) return { success: false, message: error.message };

        revalidatePath('/admin');
        return { success: true };
    } catch (error: any) {
        console.error("Error en actualizarEstadoPedido:", error);
        return { success: false, message: error.message || "Error inesperado al actualizar el estado del pedido." };
    }
}

export interface CouponFormInput {
    codigo: string;
    tipo: 'percentage' | 'fixed';
    valor: number;
    descripcion?: string;
    minimo_compra?: number;
    activo: boolean;
    fecha_expiracion?: string | null;
}

export async function crearCupon(input: CouponFormInput) {
    try {
        const authError = await ensureAdminAuth();
        if (authError) return authError;

        const codigo = input.codigo.trim().toUpperCase().replace(/\s+/g, '');
        if (!codigo) {
            return { success: false, message: "Ingresá un código para el cupón." };
        }
        const valor = Number(input.valor);
        if (isNaN(valor) || valor <= 0) {
            return { success: false, message: "El valor del descuento debe ser mayor a 0." };
        }
        if (input.tipo === 'percentage' && valor > 100) {
            return { success: false, message: "Un descuento porcentual no puede superar el 100%." };
        }

        const { data, error } = await supabase
            .from('cupones')
            .insert([
                {
                    codigo,
                    tipo: input.tipo,
                    valor,
                    descripcion: input.descripcion?.trim() || null,
                    minimo_compra: Math.max(0, Number(input.minimo_compra) || 0),
                    activo: input.activo !== false,
                    fecha_expiracion: input.fecha_expiracion || null,
                },
            ])
            .select('id, created_at, codigo, tipo, valor, descripcion, minimo_compra, activo, fecha_expiracion')
            .single();

        if (error) {
            if (error.code === '23505') {
                return { success: false, message: `Ya existe un cupón con el código "${codigo}".` };
            }
            return { success: false, message: error.message };
        }

        revalidatePath('/admin');
        return { success: true, data };
    } catch (error: any) {
        console.error("Error en crearCupon:", error);
        return { success: false, message: error.message || "Error inesperado al crear el cupón." };
    }
}

export async function actualizarCupon(id: number, input: CouponFormInput) {
    try {
        const authError = await ensureAdminAuth();
        if (authError) return authError;

        const codigo = input.codigo.trim().toUpperCase().replace(/\s+/g, '');
        if (!codigo) {
            return { success: false, message: "Ingresá un código para el cupón." };
        }
        const valor = Number(input.valor);
        if (isNaN(valor) || valor <= 0) {
            return { success: false, message: "El valor del descuento debe ser mayor a 0." };
        }
        if (input.tipo === 'percentage' && valor > 100) {
            return { success: false, message: "Un descuento porcentual no puede superar el 100%." };
        }

        const { data, error } = await supabase
            .from('cupones')
            .update({
                codigo,
                tipo: input.tipo,
                valor,
                descripcion: input.descripcion?.trim() || null,
                minimo_compra: Math.max(0, Number(input.minimo_compra) || 0),
                activo: input.activo !== false,
                fecha_expiracion: input.fecha_expiracion || null,
            })
            .eq('id', id)
            .select('id, created_at, codigo, tipo, valor, descripcion, minimo_compra, activo, fecha_expiracion')
            .single();

        if (error) {
            if (error.code === '23505') {
                return { success: false, message: `Ya existe otro cupón con el código "${codigo}".` };
            }
            return { success: false, message: error.message };
        }

        revalidatePath('/admin');
        return { success: true, data };
    } catch (error: any) {
        console.error("Error en actualizarCupon:", error);
        return { success: false, message: error.message || "Error inesperado al actualizar el cupón." };
    }
}

export async function toggleCuponActivo(id: number, activo: boolean) {
    try {
        const authError = await ensureAdminAuth();
        if (authError) return authError;

        const { error } = await supabase
            .from('cupones')
            .update({ activo })
            .eq('id', id);

        if (error) return { success: false, message: error.message };

        revalidatePath('/admin');
        return { success: true };
    } catch (error: any) {
        console.error("Error en toggleCuponActivo:", error);
        return { success: false, message: error.message || "Error inesperado al actualizar el cupón." };
    }
}

export async function eliminarCupon(id: number) {
    try {
        const authError = await ensureAdminAuth();
        if (authError) return authError;

        const { error } = await supabase
            .from('cupones')
            .delete()
            .eq('id', id);

        if (error) return { success: false, message: error.message };

        revalidatePath('/admin');
        return { success: true };
    } catch (error: any) {
        console.error("Error en eliminarCupon:", error);
        return { success: false, message: error.message || "Error inesperado al eliminar el cupón." };
    }
}
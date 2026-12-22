'use client';

import React, { useState, useEffect } from 'react';
import { CouponRecord } from '@/lib/CouponServices';
import {
    crearCupon,
    actualizarCupon,
    toggleCuponActivo,
    eliminarCupon,
} from '@/app/admin/actions';

interface AdminCouponsProps {
    initialCoupons: CouponRecord[];
    missingTable?: boolean;
    errorMessage?: string;
}

interface FormState {
    id?: number;
    codigo: string;
    tipo: 'percentage' | 'fixed';
    valor: string;
    descripcion: string;
    minimo_compra: string;
    activo: boolean;
    fecha_expiracion: string;
}

const EMPTY_FORM: FormState = {
    codigo: '',
    tipo: 'percentage',
    valor: '',
    descripcion: '',
    minimo_compra: '',
    activo: true,
    fecha_expiracion: '',
};

function toDateInputValue(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toISOString().slice(0, 10);
}

function formatExpiration(iso: string | null): { text: string; expired: boolean } {
    if (!iso) return { text: 'Sin vencimiento', expired: false };
    const d = new Date(iso);
    if (isNaN(d.getTime())) return { text: 'Sin vencimiento', expired: false };
    return {
        text: d.toLocaleDateString('es-AR'),
        expired: d.getTime() < Date.now(),
    };
}

export const AdminCoupons: React.FC<AdminCouponsProps> = ({
    initialCoupons,
    missingTable,
    errorMessage,
}) => {
    const [coupons, setCoupons] = useState<CouponRecord[]>(initialCoupons);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [form, setForm] = useState<FormState>(EMPTY_FORM);
    const [isSaving, setIsSaving] = useState(false);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [feedbackError, setFeedbackError] = useState<string | null>(null);

    useEffect(() => {
        setCoupons(initialCoupons);
    }, [initialCoupons]);

    const openNewForm = () => {
        setForm(EMPTY_FORM);
        setFeedbackError(null);
        setIsFormOpen(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const openEditForm = (coupon: CouponRecord) => {
        setForm({
            id: coupon.id,
            codigo: coupon.codigo,
            tipo: coupon.tipo,
            valor: String(coupon.valor),
            descripcion: coupon.descripcion || '',
            minimo_compra: coupon.minimo_compra ? String(coupon.minimo_compra) : '',
            activo: coupon.activo,
            fecha_expiracion: toDateInputValue(coupon.fecha_expiracion),
        });
        setFeedbackError(null);
        setIsFormOpen(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleCancel = () => {
        setIsFormOpen(false);
        setForm(EMPTY_FORM);
        setFeedbackError(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSaving) return;

        setIsSaving(true);
        setFeedbackError(null);

        const payload = {
            codigo: form.codigo,
            tipo: form.tipo,
            valor: parseFloat(form.valor),
            descripcion: form.descripcion,
            minimo_compra: form.minimo_compra ? parseFloat(form.minimo_compra) : 0,
            activo: form.activo,
            fecha_expiracion: form.fecha_expiracion
                ? new Date(`${form.fecha_expiracion}T23:59:59`).toISOString()
                : null,
        };

        try {
            const result = form.id
                ? await actualizarCupon(form.id, payload)
                : await crearCupon(payload);

            if (!result.success) {
                setFeedbackError(result.message || 'No se pudo guardar el cupón.');
                return;
            }

            if (result.data) {
                const normalized: CouponRecord = {
                    id: Number(result.data.id),
                    created_at: result.data.created_at,
                    codigo: String(result.data.codigo).toUpperCase(),
                    tipo: result.data.tipo === 'fixed' ? 'fixed' : 'percentage',
                    valor: Number(result.data.valor) || 0,
                    descripcion: result.data.descripcion || null,
                    minimo_compra: Number(result.data.minimo_compra) || 0,
                    activo: result.data.activo !== false,
                    fecha_expiracion: result.data.fecha_expiracion || null,
                };

                if (form.id) {
                    setCoupons((prev) =>
                        prev.map((c) => (c.id === normalized.id ? normalized : c))
                    );
                } else {
                    setCoupons((prev) => [normalized, ...prev]);
                }
            }

            setIsFormOpen(false);
            setForm(EMPTY_FORM);
        } catch {
            setFeedbackError('Error de conexión al guardar el cupón.');
        } finally {
            setIsSaving(false);
        }
    };

    const handleToggleActive = async (coupon: CouponRecord) => {
        if (busyId === coupon.id) return;
        const nextActive = !coupon.activo;
        setBusyId(coupon.id);
        setFeedbackError(null);

        setCoupons((prev) =>
            prev.map((c) => (c.id === coupon.id ? { ...c, activo: nextActive } : c))
        );

        try {
            const res = await toggleCuponActivo(coupon.id, nextActive);
            if (!res.success) {
                setCoupons((prev) =>
                    prev.map((c) => (c.id === coupon.id ? { ...c, activo: coupon.activo } : c))
                );
                setFeedbackError(res.message || 'No se pudo cambiar el estado del cupón.');
            }
        } catch {
            setCoupons((prev) =>
                prev.map((c) => (c.id === coupon.id ? { ...c, activo: coupon.activo } : c))
            );
            setFeedbackError('Error de conexión al actualizar el cupón.');
        } finally {
            setBusyId(null);
        }
    };

    const handleDelete = async (coupon: CouponRecord) => {
        if (busyId === coupon.id) return;
        if (!confirm(`¿Eliminar el cupón "${coupon.codigo}"?`)) return;

        setBusyId(coupon.id);
        setFeedbackError(null);

        try {
            const res = await eliminarCupon(coupon.id);
            if (!res.success) {
                setFeedbackError(res.message || 'No se pudo eliminar el cupón.');
                return;
            }
            setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
        } catch {
            setFeedbackError('Error de conexión al eliminar el cupón.');
        } finally {
            setBusyId(null);
        }
    };

    if (missingTable) {
        return (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-800/60 dark:bg-amber-900/20">
                <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-amber-600 dark:text-amber-400 text-2xl mt-0.5">
                        local_offer
                    </span>
                    <div className="space-y-1">
                        <h2 className="text-base font-bold text-amber-900 dark:text-amber-200">
                            Falta crear la tabla de cupones en Supabase
                        </h2>
                        <p className="text-sm text-amber-800 dark:text-amber-300">
                            Ejecutá el archivo{' '}
                            <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs dark:bg-amber-950">
                                supabase/cupones.sql
                            </code>{' '}
                            en el SQL Editor de Supabase para crear, editar y pausar cupones desde aquí. Mientras tanto, la tienda sigue usando los cupones de respaldo configurados en <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs dark:bg-amber-950">lib/coupons.ts</code>.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                        Cupones de Descuento
                    </h1>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Creá y administrá códigos promocionales para aplicar en el carrito.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={openNewForm}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3994ef] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#3994ef]/90"
                >
                    <span className="material-symbols-outlined text-[18px]">add</span>
                    Nuevo Cupón
                </button>
            </div>

            {(feedbackError || errorMessage) && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800/60 dark:bg-red-900/20 dark:text-red-300">
                    <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-lg">error</span>
                        <span>{feedbackError || errorMessage}</span>
                    </div>
                    {feedbackError && (
                        <button
                            type="button"
                            onClick={() => setFeedbackError(null)}
                            className="text-red-500 hover:text-red-700"
                        >
                            <span className="material-symbols-outlined text-lg">close</span>
                        </button>
                    )}
                </div>
            )}

            {/* Formulario crear / editar */}
            {isFormOpen && (
                <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/50">
                    <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                            {form.id ? `Editar Cupón (${form.codigo})` : 'Crear Nuevo Cupón'}
                        </h2>
                    </div>
                    <form onSubmit={handleSubmit} className="p-6 space-y-5">
                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="coupon-codigo"
                                    className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
                                >
                                    Código *
                                </label>
                                <input
                                    id="coupon-codigo"
                                    type="text"
                                    required
                                    placeholder="Ej: BIENVENIDA10"
                                    value={form.codigo}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            codigo: e.target.value.toUpperCase().replace(/\s+/g, ''),
                                        }))
                                    }
                                    className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold uppercase tracking-wide text-slate-900 shadow-sm focus:border-[#3994ef] focus:outline-none focus:ring-1 focus:ring-[#3994ef] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="coupon-tipo"
                                    className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
                                >
                                    Tipo de descuento *
                                </label>
                                <select
                                    id="coupon-tipo"
                                    value={form.tipo}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            tipo: e.target.value as 'percentage' | 'fixed',
                                        }))
                                    }
                                    className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm focus:border-[#3994ef] focus:outline-none focus:ring-1 focus:ring-[#3994ef] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                >
                                    <option value="percentage">Porcentaje (%)</option>
                                    <option value="fixed">Monto fijo ($)</option>
                                </select>
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="coupon-valor"
                                    className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
                                >
                                    {form.tipo === 'percentage' ? 'Porcentaje (%) *' : 'Monto ($) *'}
                                </label>
                                <input
                                    id="coupon-valor"
                                    type="number"
                                    required
                                    min="1"
                                    max={form.tipo === 'percentage' ? '100' : undefined}
                                    step="0.01"
                                    placeholder={form.tipo === 'percentage' ? 'Ej: 10' : 'Ej: 5000'}
                                    value={form.valor}
                                    onChange={(e) =>
                                        setForm((prev) => ({ ...prev, valor: e.target.value }))
                                    }
                                    className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm focus:border-[#3994ef] focus:outline-none focus:ring-1 focus:ring-[#3994ef] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="coupon-minimo"
                                    className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
                                >
                                    Compra mínima ($)
                                </label>
                                <input
                                    id="coupon-minimo"
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    placeholder="0 (sin mínimo)"
                                    value={form.minimo_compra}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            minimo_compra: e.target.value,
                                        }))
                                    }
                                    className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm focus:border-[#3994ef] focus:outline-none focus:ring-1 focus:ring-[#3994ef] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </div>

                            <div className="flex flex-col gap-1.5">
                                <label
                                    htmlFor="coupon-expiracion"
                                    className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
                                >
                                    Fecha de vencimiento (opcional)
                                </label>
                                <input
                                    id="coupon-expiracion"
                                    type="date"
                                    value={form.fecha_expiracion}
                                    onChange={(e) =>
                                        setForm((prev) => ({
                                            ...prev,
                                            fecha_expiracion: e.target.value,
                                        }))
                                    }
                                    className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm focus:border-[#3994ef] focus:outline-none focus:ring-1 focus:ring-[#3994ef] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                                />
                            </div>

                            <div className="flex flex-col justify-end pb-1">
                                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={form.activo}
                                        onChange={(e) =>
                                            setForm((prev) => ({ ...prev, activo: e.target.checked }))
                                        }
                                        className="size-4 rounded border-slate-300 text-[#3994ef] focus:ring-[#3994ef]"
                                    />
                                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                                        Cupón activo
                                    </span>
                                </label>
                            </div>
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label
                                htmlFor="coupon-descripcion"
                                className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400"
                            >
                                Descripción visible al aplicar (opcional)
                            </label>
                            <input
                                id="coupon-descripcion"
                                type="text"
                                placeholder="Ej: 10% de descuento en toda la tienda"
                                value={form.descripcion}
                                onChange={(e) =>
                                    setForm((prev) => ({ ...prev, descripcion: e.target.value }))
                                }
                                className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 shadow-sm focus:border-[#3994ef] focus:outline-none focus:ring-1 focus:ring-[#3994ef] dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={handleCancel}
                                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                                Cancelar
                            </button>
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="inline-flex items-center gap-2 rounded-lg bg-[#3994ef] px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#3994ef]/90 disabled:opacity-60"
                            >
                                {isSaving && (
                                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                                )}
                                {form.id ? 'Guardar Cambios' : 'Crear Cupón'}
                            </button>
                        </div>
                    </form>
                </section>
            )}

            {/* Tabla de cupones */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/50">
                {coupons.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                        <span className="material-symbols-outlined text-5xl text-slate-300 dark:text-slate-600 mb-3">
                            local_offer
                        </span>
                        <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">
                            Todavía no hay cupones cargados
                        </h3>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            Creá el primer cupón con el botón &quot;Nuevo Cupón&quot;.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm leading-6">
                            <thead className="border-b border-slate-200 bg-slate-50/50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                                <tr>
                                    <th className="px-5 py-4 font-medium">Código</th>
                                    <th className="px-5 py-4 font-medium">Descuento</th>
                                    <th className="px-5 py-4 font-medium">Mínimo</th>
                                    <th className="px-5 py-4 font-medium">Vencimiento</th>
                                    <th className="px-5 py-4 font-medium">Estado</th>
                                    <th className="px-5 py-4 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {coupons.map((coupon) => {
                                    const exp = formatExpiration(coupon.fecha_expiracion);
                                    return (
                                        <tr
                                            key={coupon.id}
                                            className="transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                                        >
                                            <td className="px-5 py-4">
                                                <div className="font-black tracking-wide text-slate-900 dark:text-white">
                                                    {coupon.codigo}
                                                </div>
                                                {coupon.descripcion && (
                                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                                        {coupon.descripcion}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4">
                                                <span className="inline-flex items-center rounded-md bg-primary/10 px-2.5 py-1 text-xs font-bold text-[#3994ef]">
                                                    {coupon.tipo === 'percentage'
                                                        ? `${coupon.valor}% OFF`
                                                        : `$${coupon.valor.toLocaleString('es-AR')} OFF`}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4 text-slate-600 dark:text-slate-300">
                                                {coupon.minimo_compra > 0
                                                    ? `$${coupon.minimo_compra.toLocaleString('es-AR')}`
                                                    : 'Sin mínimo'}
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4">
                                                <span
                                                    className={`text-xs font-medium ${
                                                        exp.expired
                                                            ? 'text-red-500 dark:text-red-400'
                                                            : 'text-slate-500 dark:text-slate-400'
                                                    }`}
                                                >
                                                    {exp.text}
                                                    {exp.expired ? ' (Vencido)' : ''}
                                                </span>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4">
                                                <button
                                                    type="button"
                                                    disabled={busyId === coupon.id}
                                                    onClick={() => handleToggleActive(coupon)}
                                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors disabled:opacity-50 ${
                                                        coupon.activo
                                                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-900/25 dark:text-emerald-300'
                                                            : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                                                    }`}
                                                >
                                                    <span
                                                        className={`size-1.5 rounded-full ${
                                                            coupon.activo ? 'bg-emerald-500' : 'bg-slate-400'
                                                        }`}
                                                    ></span>
                                                    {coupon.activo ? 'Activo' : 'Pausado'}
                                                </button>
                                            </td>
                                            <td className="whitespace-nowrap px-5 py-4 text-right">
                                                <div className="flex justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditForm(coupon)}
                                                        title="Editar cupón"
                                                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#3994ef] dark:hover:bg-slate-800"
                                                    >
                                                        <span className="material-symbols-outlined text-[20px]">edit</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={busyId === coupon.id}
                                                        onClick={() => handleDelete(coupon)}
                                                        title="Eliminar cupón"
                                                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-50 dark:hover:bg-red-900/20"
                                                    >
                                                        <span className="material-symbols-outlined text-[20px]">delete</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};

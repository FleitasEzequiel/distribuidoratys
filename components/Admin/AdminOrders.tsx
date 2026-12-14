'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { OrderRecord, OrderStatus } from '@/lib/orders';
import { actualizarEstadoPedido } from '@/app/admin/actions';
import { downloadOrderPdf, getDeliveryMethodLabel } from '@/lib/orderPdf';

interface AdminOrdersProps {
    initialOrders: OrderRecord[];
    totalPages: number;
    currentPage: number;
    totalCount: number;
    statusCounts: {
        all: number;
        Pendiente: number;
        Armado: number;
        Enviado: number;
    };
    currentStatus: string;
    currentSearch: string;
    missingTable?: boolean;
    errorMessage?: string;
}

const ORDER_STATUSES: OrderStatus[] = ['Pendiente', 'Armado', 'Enviado'];

function getStatusBadgeClasses(status: OrderStatus): string {
    switch (status) {
        case 'Pendiente':
            return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/25 dark:text-amber-300 dark:border-amber-800/60';
        case 'Armado':
            return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/25 dark:text-sky-300 dark:border-sky-800/60';
        case 'Enviado':
            return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/25 dark:text-emerald-300 dark:border-emerald-800/60';
    }
}

function formatDateTime(iso: string): string {
    try {
        return new Date(iso).toLocaleString('es-AR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return iso;
    }
}

function normalizePhoneForWhatsApp(phone: string): string {
    return phone.replace(/\D/g, '');
}

export const AdminOrders: React.FC<AdminOrdersProps> = ({
    initialOrders,
    totalPages,
    currentPage,
    totalCount,
    statusCounts,
    currentStatus,
    currentSearch,
    missingTable,
    errorMessage,
}) => {
    const router = useRouter();
    const [orders, setOrders] = useState<OrderRecord[]>(initialOrders);
    const [counts, setCounts] = useState(statusCounts);
    const [search, setSearch] = useState(currentSearch);
    const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
    const [updatingId, setUpdatingId] = useState<number | null>(null);
    const [downloadingId, setDownloadingId] = useState<number | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const isFirstRender = useRef(true);

    useEffect(() => {
        setOrders(initialOrders);
    }, [initialOrders]);

    useEffect(() => {
        setCounts(statusCounts);
    }, [statusCounts]);

    useEffect(() => {
        setSearch(currentSearch);
    }, [currentSearch]);

    const buildOrdersUrl = (opts: { estado?: string; q?: string; page?: number }) => {
        const params = new URLSearchParams();
        params.set('tab', 'pedidos');
        const nextStatus = opts.estado !== undefined ? opts.estado : currentStatus;
        const nextQuery = opts.q !== undefined ? opts.q : search;
        const nextPage = opts.page !== undefined ? opts.page : 1;

        if (nextStatus && nextStatus !== 'Todos') {
            params.set('estado', nextStatus);
        }
        if (nextQuery && nextQuery.trim()) {
            params.set('q', nextQuery.trim());
        }
        if (nextPage > 1) {
            params.set('page', String(nextPage));
        }

        return `/admin?${params.toString()}`;
    };

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;
            return;
        }
        if (search === currentSearch) return;

        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
            router.push(buildOrdersUrl({ q: search, page: 1 }));
        }, 400);

        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [search]);

    const handleStatusChange = async (order: OrderRecord, newStatus: OrderStatus) => {
        if (order.estado === newStatus || updatingId === order.id) return;

        const prevStatus = order.estado;
        setUpdatingId(order.id);
        setActionError(null);

        // Actualización optimista
        setOrders((prev) =>
            prev.map((o) => (o.id === order.id ? { ...o, estado: newStatus } : o))
        );
        setSelectedOrder((prev) =>
            prev && prev.id === order.id ? { ...prev, estado: newStatus } : prev
        );
        setCounts((prev) => ({
            ...prev,
            [prevStatus]: Math.max(0, prev[prevStatus] - 1),
            [newStatus]: prev[newStatus] + 1,
        }));

        try {
            const result = await actualizarEstadoPedido(order.id, newStatus);
            if (!result.success) {
                // Rollback
                setOrders((prev) =>
                    prev.map((o) => (o.id === order.id ? { ...o, estado: prevStatus } : o))
                );
                setSelectedOrder((prev) =>
                    prev && prev.id === order.id ? { ...prev, estado: prevStatus } : prev
                );
                setCounts((prev) => ({
                    ...prev,
                    [newStatus]: Math.max(0, prev[newStatus] - 1),
                    [prevStatus]: prev[prevStatus] + 1,
                }));
                setActionError(result.message || 'No se pudo actualizar el estado del pedido.');
            }
        } catch {
            setOrders((prev) =>
                prev.map((o) => (o.id === order.id ? { ...o, estado: prevStatus } : o))
            );
            setSelectedOrder((prev) =>
                prev && prev.id === order.id ? { ...prev, estado: prevStatus } : prev
            );
            setCounts((prev) => ({
                ...prev,
                [newStatus]: Math.max(0, prev[newStatus] - 1),
                [prevStatus]: prev[prevStatus] + 1,
            }));
            setActionError('Error de conexión al actualizar el estado.');
        } finally {
            setUpdatingId(null);
        }
    };

    const handleDownloadPdf = async (order: OrderRecord) => {
        if (downloadingId === order.id) return;
        setDownloadingId(order.id);
        try {
            await downloadOrderPdf(order);
        } finally {
            setDownloadingId(null);
        }
    };

    if (missingTable) {
        return (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-800/60 dark:bg-amber-900/20">
                <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-amber-600 dark:text-amber-400 text-2xl mt-0.5">
                        database
                    </span>
                    <div className="space-y-1">
                        <h2 className="text-base font-bold text-amber-900 dark:text-amber-200">
                            Falta crear las tablas de pedidos en Supabase
                        </h2>
                        <p className="text-sm text-amber-800 dark:text-amber-300">
                            Ejecutá el archivo <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs dark:bg-amber-950">supabase/pedidos.sql</code> en el SQL Editor de tu proyecto de Supabase para empezar a recibir y administrar pedidos aquí.
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                        Gestión de Pedidos
                    </h1>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Visualizá los pedidos recibidos, descargá sus comprobantes en PDF y actualizá su estado.
                    </p>
                </div>
            </div>

            {/* Tarjetas resumen por estado */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                    {
                        key: 'Todos',
                        label: 'Total Pedidos',
                        count: counts.all,
                        icon: 'receipt_long',
                        iconBg: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
                    },
                    {
                        key: 'Pendiente',
                        label: 'Pendientes',
                        count: counts.Pendiente,
                        icon: 'schedule',
                        iconBg: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
                    },
                    {
                        key: 'Armado',
                        label: 'Armados',
                        count: counts.Armado,
                        icon: 'inventory_2',
                        iconBg: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
                    },
                    {
                        key: 'Enviado',
                        label: 'Enviados',
                        count: counts.Enviado,
                        icon: 'local_shipping',
                        iconBg: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
                    },
                ].map((card) => {
                    const isActive = (currentStatus || 'Todos') === card.key;
                    return (
                        <Link
                            key={card.key}
                            href={buildOrdersUrl({ estado: card.key, page: 1 })}
                            className={`flex items-center justify-between rounded-xl border p-4 transition-all ${
                                isActive
                                    ? 'border-[#3994ef] bg-[#3994ef]/5 shadow-sm dark:border-[#3994ef] dark:bg-[#3994ef]/10'
                                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/50 dark:hover:border-slate-700'
                            }`}
                        >
                            <div>
                                <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    {card.label}
                                </p>
                                <p className="mt-1 text-2xl font-black text-slate-900 dark:text-white">
                                    {card.count}
                                </p>
                            </div>
                            <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.iconBg}`}>
                                <span className="material-symbols-outlined text-[22px]">{card.icon}</span>
                            </div>
                        </Link>
                    );
                })}
            </div>

            {/* Filtros */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-slate-400">
                        search
                    </span>
                    <input
                        type="text"
                        placeholder="Buscar por Nº pedido, cliente, teléfono o DNI..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition-all placeholder:text-slate-400 focus:border-[#3994ef] focus:ring-1 focus:ring-[#3994ef] dark:border-slate-800 dark:bg-slate-900/50 dark:text-white"
                    />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {(['Todos', ...ORDER_STATUSES] as const).map((statusOption) => {
                        const active = (currentStatus || 'Todos') === statusOption;
                        return (
                            <Link
                                key={statusOption}
                                href={buildOrdersUrl({ estado: statusOption, page: 1 })}
                                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                                    active
                                        ? 'bg-[#3994ef] text-white shadow-sm'
                                        : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-300 dark:hover:bg-slate-800'
                                }`}
                            >
                                {statusOption}
                            </Link>
                        );
                    })}
                </div>
            </div>

            {(actionError || errorMessage) && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800/60 dark:bg-red-900/20 dark:text-red-300">
                    <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-lg">error</span>
                        <span>{actionError || errorMessage}</span>
                    </div>
                    {actionError && (
                        <button
                            type="button"
                            onClick={() => setActionError(null)}
                            className="text-red-500 hover:text-red-700"
                        >
                            <span className="material-symbols-outlined text-lg">close</span>
                        </button>
                    )}
                </div>
            )}

            {/* Tabla de pedidos */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/50">
                {orders.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                        <span className="material-symbols-outlined text-5xl text-slate-300 dark:text-slate-600 mb-3">
                            inbox
                        </span>
                        <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">
                            No hay pedidos para mostrar
                        </h3>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            {currentSearch || (currentStatus && currentStatus !== 'Todos')
                                ? 'Probá cambiando el filtro o limpiando la búsqueda.'
                                : 'Cuando un cliente finalice un pedido en la tienda, aparecerá aquí.'}
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm leading-6">
                                <thead className="border-b border-slate-200 bg-slate-50/50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                                    <tr>
                                        <th className="px-5 py-4 font-medium">Pedido</th>
                                        <th className="px-5 py-4 font-medium">Cliente</th>
                                        <th className="px-5 py-4 font-medium">Entrega</th>
                                        <th className="px-5 py-4 font-medium">Total</th>
                                        <th className="px-5 py-4 font-medium">Estado</th>
                                        <th className="px-5 py-4 text-right font-medium">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {orders.map((order) => {
                                        const fullName = [order.cliente_nombre, order.cliente_apellido]
                                            .filter(Boolean)
                                            .join(' ');
                                        const itemsCount = (order.pedido_items || []).reduce(
                                            (acc, it) => acc + it.cantidad,
                                            0
                                        );

                                        return (
                                            <tr
                                                key={order.id}
                                                className="group transition-colors hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                                            >
                                                <td className="whitespace-nowrap px-5 py-4">
                                                    <div className="font-bold text-slate-900 dark:text-white">
                                                        #{order.id}
                                                    </div>
                                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                                        {formatDateTime(order.created_at)}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="font-semibold text-slate-900 dark:text-white">
                                                        {fullName}
                                                    </div>
                                                    <div className="text-xs text-slate-500 dark:text-slate-400">
                                                        {order.cliente_telefono}
                                                        {order.cliente_documento ? ` · ${order.cliente_documento}` : ''}
                                                    </div>
                                                </td>
                                                <td className="px-5 py-4">
                                                    <div className="font-medium text-slate-700 dark:text-slate-200">
                                                        {getDeliveryMethodLabel(order.metodo_entrega)}
                                                    </div>
                                                    {order.direccion && (
                                                        <div className="text-xs text-slate-500 dark:text-slate-400 max-w-[220px] truncate">
                                                            {order.direccion}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-4">
                                                    <div className="font-bold text-slate-900 dark:text-white">
                                                        ${order.total.toLocaleString('es-AR')}
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                                        <span>{itemsCount} {itemsCount === 1 ? 'un.' : 'un.'}</span>
                                                        {order.cupon_codigo && order.descuento > 0 && (
                                                            <span className="inline-flex items-center rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                                                                {order.cupon_codigo}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-4">
                                                    <select
                                                        aria-label={`Estado del pedido #${order.id}`}
                                                        value={order.estado}
                                                        disabled={updatingId === order.id}
                                                        onChange={(e) =>
                                                            handleStatusChange(order, e.target.value as OrderStatus)
                                                        }
                                                        className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none transition-colors disabled:opacity-60 ${getStatusBadgeClasses(
                                                            order.estado
                                                        )}`}
                                                    >
                                                        {ORDER_STATUSES.map((st) => (
                                                            <option
                                                                key={st}
                                                                value={st}
                                                                className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white"
                                                            >
                                                                {st}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-4 text-right">
                                                    <div className="flex justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => setSelectedOrder(order)}
                                                            title="Ver detalle del pedido"
                                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-[#3994ef] dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                                        >
                                                            <span className="material-symbols-outlined text-[16px]">
                                                                visibility
                                                            </span>
                                                            <span className="hidden md:inline">Ver</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDownloadPdf(order)}
                                                            disabled={downloadingId === order.id}
                                                            title="Descargar PDF del pedido"
                                                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#3994ef]/40 hover:bg-[#3994ef]/10 hover:text-[#3994ef] disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                                                        >
                                                            <span className="material-symbols-outlined text-[16px]">
                                                                picture_as_pdf
                                                            </span>
                                                            <span className="hidden md:inline">PDF</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        {/* Paginación */}
                        <div className="flex items-center justify-between border-t border-slate-200 px-6 py-4 dark:border-slate-800">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Mostrando {orders.length} de {totalCount} pedidos
                            </p>
                            <div className="flex items-center gap-2">
                                {currentPage > 1 && (
                                    <Link
                                        href={buildOrdersUrl({ page: currentPage - 1 })}
                                        className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                                    </Link>
                                )}

                                <div className="flex items-center gap-1 mx-2">
                                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                                        <Link
                                            key={p}
                                            href={buildOrdersUrl({ page: p })}
                                            className={`flex h-8 w-8 items-center justify-center rounded-md text-xs font-bold transition-colors ${
                                                p === currentPage
                                                    ? 'bg-[#3994ef] text-white'
                                                    : 'border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                                            }`}
                                        >
                                            {p}
                                        </Link>
                                    ))}
                                </div>

                                {currentPage < totalPages && (
                                    <Link
                                        href={buildOrdersUrl({ page: currentPage + 1 })}
                                        className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                                    </Link>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Modal de Detalle del Pedido */}
            {selectedOrder && (
                <div
                    aria-labelledby="order-detail-title"
                    aria-modal="true"
                    className="fixed inset-0 z-50 overflow-y-auto"
                    role="dialog"
                >
                    <div
                        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm transition-opacity"
                        onClick={() => setSelectedOrder(null)}
                    ></div>
                    <div className="flex min-h-full items-end justify-center p-4 sm:items-center">
                        <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
                            {/* Header del modal */}
                            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5 dark:border-slate-800">
                                <div>
                                    <div className="flex items-center gap-3">
                                        <h3
                                            id="order-detail-title"
                                            className="text-xl font-bold text-slate-900 dark:text-white"
                                        >
                                            Pedido #{selectedOrder.id}
                                        </h3>
                                        <span
                                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${getStatusBadgeClasses(
                                                selectedOrder.estado
                                            )}`}
                                        >
                                            {selectedOrder.estado}
                                        </span>
                                    </div>
                                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                        Registrado el {formatDateTime(selectedOrder.created_at)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedOrder(null)}
                                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                                >
                                    <span className="material-symbols-outlined">close</span>
                                </button>
                            </div>

                            {/* Cuerpo */}
                            <div className="max-h-[70vh] overflow-y-auto px-6 py-5 space-y-6 custom-scrollbar">
                                {/* Datos de cliente y entrega */}
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40 space-y-1.5 text-sm">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                            Cliente
                                        </p>
                                        <p className="font-bold text-slate-900 dark:text-white">
                                            {[selectedOrder.cliente_nombre, selectedOrder.cliente_apellido]
                                                .filter(Boolean)
                                                .join(' ')}
                                        </p>
                                        {selectedOrder.cliente_documento && (
                                            <p className="text-slate-600 dark:text-slate-300">
                                                DNI / CUIL: {selectedOrder.cliente_documento}
                                            </p>
                                        )}
                                        <p className="text-slate-600 dark:text-slate-300">
                                            Tel: {selectedOrder.cliente_telefono}
                                        </p>
                                        {selectedOrder.cliente_cuenta && (
                                            <p className="text-slate-600 dark:text-slate-300">
                                                Nº Cuenta: {selectedOrder.cliente_cuenta}
                                            </p>
                                        )}
                                    </div>

                                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40 space-y-1.5 text-sm">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                            Entrega
                                        </p>
                                        <p className="font-bold text-slate-900 dark:text-white">
                                            {getDeliveryMethodLabel(selectedOrder.metodo_entrega)}
                                        </p>
                                        {selectedOrder.direccion && (
                                            <p className="text-slate-600 dark:text-slate-300">
                                                {selectedOrder.direccion}
                                            </p>
                                        )}
                                        {(selectedOrder.localidad ||
                                            selectedOrder.provincia ||
                                            selectedOrder.codigo_postal) && (
                                            <p className="text-slate-600 dark:text-slate-300">
                                                {[
                                                    selectedOrder.localidad,
                                                    selectedOrder.provincia,
                                                    selectedOrder.codigo_postal
                                                        ? `CP ${selectedOrder.codigo_postal}`
                                                        : null,
                                                ]
                                                    .filter(Boolean)
                                                    .join(', ')}
                                            </p>
                                        )}
                                        {selectedOrder.transporte && (
                                            <p className="text-slate-600 dark:text-slate-300">
                                                Transporte: {selectedOrder.transporte}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {selectedOrder.notas && (
                                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 text-sm dark:border-slate-800 dark:bg-slate-800/40">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                                            Notas del cliente
                                        </p>
                                        <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                                            {selectedOrder.notas}
                                        </p>
                                    </div>
                                )}

                                {/* Tabla de productos */}
                                <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                                            <tr>
                                                <th className="px-4 py-3 font-semibold">Producto</th>
                                                <th className="px-4 py-3 text-center font-semibold">Cant.</th>
                                                <th className="px-4 py-3 text-right font-semibold">Precio Un.</th>
                                                <th className="px-4 py-3 text-right font-semibold">Subtotal</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {(selectedOrder.pedido_items || []).map((item) => (
                                                <tr key={item.id}>
                                                    <td className="px-4 py-3">
                                                        <p className="font-semibold text-slate-900 dark:text-white">
                                                            {item.producto_nombre}
                                                        </p>
                                                        {item.nota && (
                                                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                                                Nota: {item.nota}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-center font-medium text-slate-700 dark:text-slate-300">
                                                        {item.cantidad}
                                                    </td>
                                                    <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-400">
                                                        ${item.precio_unitario.toLocaleString('es-AR')}
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-bold text-slate-900 dark:text-white">
                                                        ${item.subtotal.toLocaleString('es-AR')}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Totales */}
                                <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50 space-y-2 text-sm">
                                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                        <span>Subtotal</span>
                                        <span className="font-semibold text-slate-900 dark:text-white">
                                            ${selectedOrder.subtotal.toLocaleString('es-AR')}
                                        </span>
                                    </div>
                                    {selectedOrder.descuento > 0 && (
                                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                                            <span>
                                                Descuento
                                                {selectedOrder.cupon_codigo
                                                    ? ` (${selectedOrder.cupon_codigo})`
                                                    : ''}
                                            </span>
                                            <span>-${selectedOrder.descuento.toLocaleString('es-AR')}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-black text-slate-900 dark:border-slate-700 dark:text-white">
                                        <span>Total Final</span>
                                        <span className="text-[#3994ef]">
                                            ${selectedOrder.total.toLocaleString('es-AR')}
                                        </span>
                                    </div>
                                </div>

                                {/* Cambiar estado desde el modal */}
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                    <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                        Cambiar estado del pedido:
                                    </span>
                                    <div className="flex gap-2">
                                        {ORDER_STATUSES.map((st) => {
                                            const active = selectedOrder.estado === st;
                                            return (
                                                <button
                                                    key={st}
                                                    type="button"
                                                    disabled={updatingId === selectedOrder.id}
                                                    onClick={() => handleStatusChange(selectedOrder, st)}
                                                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-all disabled:opacity-60 ${
                                                        active
                                                            ? getStatusBadgeClasses(st) + ' ring-2 ring-offset-1 ring-current dark:ring-offset-slate-900'
                                                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                                    }`}
                                                >
                                                    {st}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            {/* Footer del modal */}
                            <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 bg-slate-50 px-6 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-800/40">
                                {normalizePhoneForWhatsApp(selectedOrder.cliente_telefono) ? (
                                    <a
                                        href={`https://wa.me/${normalizePhoneForWhatsApp(
                                            selectedOrder.cliente_telefono
                                        )}?text=${encodeURIComponent(
                                            `¡Hola ${selectedOrder.cliente_nombre}! Te escribimos de Distribuidora TyS por tu pedido #${selectedOrder.id} (Estado: ${selectedOrder.estado}).`
                                        )}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#20bd5a] transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">chat</span>
                                        Escribir al cliente
                                    </a>
                                ) : (
                                    <div />
                                )}

                                <div className="flex flex-col-reverse gap-2.5 sm:flex-row">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedOrder(null)}
                                        className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                    >
                                        Cerrar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDownloadPdf(selectedOrder)}
                                        disabled={downloadingId === selectedOrder.id}
                                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3994ef] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#3994ef]/90 disabled:opacity-60 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-[18px]">
                                            picture_as_pdf
                                        </span>
                                        Descargar PDF
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

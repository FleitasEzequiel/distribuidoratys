import Image from "next/image";
import React from "react";
import { getStockBadgeInfo } from "@/lib/stock";

interface AdminProductRowProps {
    product: {
        id: string;
        nombre: string;
        precio?: number;
        stock?: number | null;
        imagen?: string;
        categoria: {
            id: number;
            nombre: string;
        };
    };
    onEdit?: (product: any) => void;
    onDelete?: (id: string) => void;
    onAdjustStock?: (product: any, newStock: number) => void;
    isUpdatingStock?: boolean;
    missingStockColumn?: boolean;
}

export const AdminProductRow: React.FC<AdminProductRowProps> = ({
    product,
    onEdit,
    onDelete,
    onAdjustStock,
    isUpdatingStock,
    missingStockColumn,
}) => {
    const stockInfo = getStockBadgeInfo(product.stock);
    const hasStockValue = product.stock !== null && product.stock !== undefined && !missingStockColumn;
    const currentStock = hasStockValue ? Number(product.stock) : 0;

    return (
        <tr className="group transition-colors hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
            <td className="whitespace-nowrap px-6 py-4">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                    <Image
                        alt={product.nombre}
                        width={48}
                        height={48}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        src={product.imagen || `https://xjbifzftvlakgoyrnxrz.supabase.co/storage/v1/object/public/Distribuidora%20TyS/${product.id}.jpg`}
                    />
                </div>
            </td>
            <td className="px-6 py-4 font-semibold text-slate-900 dark:text-white">
                <div className="max-w-[260px] truncate">{product.nombre}</div>
            </td>
            <td className="whitespace-nowrap px-6 py-4 text-slate-500 dark:text-slate-400">
                {product.categoria?.nombre || "Sin categoría"}
            </td>
            <td className="whitespace-nowrap px-6 py-4 font-semibold text-slate-700 dark:text-slate-200">
                {product.precio && product.precio > 0
                    ? `$${Number(product.precio).toLocaleString('es-AR')}`
                    : <span className="text-xs text-slate-400">Sin precio</span>}
            </td>
            <td className="whitespace-nowrap px-6 py-4">
                {hasStockValue ? (
                    <div className="flex items-center gap-2.5">
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold ${stockInfo.classes}`}
                        >
                            <span className={`size-1.5 rounded-full ${stockInfo.dotClass}`}></span>
                            {stockInfo.label}
                        </span>
                        <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800">
                            <button
                                type="button"
                                disabled={isUpdatingStock || currentStock <= 0}
                                onClick={() => onAdjustStock?.(product, Math.max(0, currentStock - 1))}
                                aria-label={`Restar stock a ${product.nombre}`}
                                className="flex size-6 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-white hover:text-red-500 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700"
                            >
                                <span className="material-symbols-outlined text-[15px]">remove</span>
                            </button>
                            <span className="min-w-8 text-center text-xs font-bold text-slate-900 dark:text-white">
                                {currentStock}
                            </span>
                            <button
                                type="button"
                                disabled={isUpdatingStock}
                                onClick={() => onAdjustStock?.(product, currentStock + 1)}
                                aria-label={`Sumar stock a ${product.nombre}`}
                                className="flex size-6 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-white hover:text-[#3994ef] disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700"
                            >
                                <span className="material-symbols-outlined text-[15px]">add</span>
                            </button>
                        </div>
                    </div>
                ) : (
                    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stockInfo.classes}`}>
                        {stockInfo.label}
                    </span>
                )}
            </td>
            <td className="whitespace-nowrap px-6 py-4 text-right">
                <div className="flex justify-end gap-2">
                    <button
                        onClick={() => onEdit?.(product)}
                        title="Editar producto"
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#3994ef] dark:hover:bg-slate-800"
                    >
                        <span className="material-symbols-outlined text-[20px]">edit</span>
                    </button>
                    <button
                        onClick={() => onDelete?.(product.id)}
                        title="Eliminar producto"
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
                    >
                        <span className="material-symbols-outlined text-[20px]">delete</span>
                    </button>
                </div>
            </td>
        </tr>
    );
};

export const LOW_STOCK_THRESHOLD = 5;

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'unknown';

export type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';

export function getStockStatus(stock?: number | null): StockStatus {
    if (stock === null || stock === undefined || isNaN(Number(stock))) {
        return 'unknown';
    }
    const qty = Number(stock);
    if (qty <= 0) return 'out_of_stock';
    if (qty <= LOW_STOCK_THRESHOLD) return 'low_stock';
    return 'in_stock';
}

export function getStockBadgeInfo(stock?: number | null): {
    status: StockStatus;
    label: string;
    classes: string;
    dotClass: string;
} {
    const status = getStockStatus(stock);
    switch (status) {
        case 'out_of_stock':
            return {
                status,
                label: 'Sin stock',
                classes:
                    'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/25 dark:text-red-300 dark:border-red-800/60',
                dotClass: 'bg-red-500',
            };
        case 'low_stock':
            return {
                status,
                label: 'Stock bajo',
                classes:
                    'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/25 dark:text-amber-300 dark:border-amber-800/60',
                dotClass: 'bg-amber-500',
            };
        case 'in_stock':
            return {
                status,
                label: 'En stock',
                classes:
                    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/25 dark:text-emerald-300 dark:border-emerald-800/60',
                dotClass: 'bg-emerald-500',
            };
        default:
            return {
                status: 'unknown',
                label: 'Sin configurar',
                classes:
                    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
                dotClass: 'bg-slate-400',
            };
    }
}

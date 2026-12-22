"use cache"

import { createClient } from "@/lib/supabase/client";
import { cacheTag } from "next/cache";
import { LOW_STOCK_THRESHOLD, StockFilter } from "@/lib/stock";

const supabase = await createClient();

export interface StockSummary {
    total: number;
    inStock: number;
    lowStock: number;
    outOfStock: number;
}

export const getProducts = async (
    category?: number,
    page: number = 1,
    searchTerm?: string,
    stockFilter?: StockFilter
) => {
    'use cache'
    cacheTag('products-tag')

    const pageSize = 12;
    const safePage = Math.max(1, page);
    const from = (safePage - 1) * pageSize;
    const to = from + pageSize - 1;

    const buildQuery = (includeStock: boolean) => {
        const selectFields = includeStock
            ? 'id,nombre,descripcion,precio,stock,categoria (nombre,id)'
            : 'id,nombre,descripcion,precio,categoria (nombre,id)';

        let q = supabase
            .from('productos')
            .select(selectFields, { count: 'exact' });

        if (category && category !== 0) {
            q = q.eq('categoria_id', category);
        }

        if (searchTerm && searchTerm.trim() !== "") {
            q = q.ilike('nombre', `%${searchTerm.trim()}%`);
        }

        if (includeStock && stockFilter && stockFilter !== 'all') {
            if (stockFilter === 'out_of_stock') {
                q = q.lte('stock', 0);
            } else if (stockFilter === 'low_stock') {
                q = q.gt('stock', 0).lte('stock', LOW_STOCK_THRESHOLD);
            } else if (stockFilter === 'in_stock') {
                q = q.gt('stock', LOW_STOCK_THRESHOLD);
            }
        }

        return q.order('id', { ascending: true }).range(from, to);
    };

    const { data, error, count } = await buildQuery(true);

    if (error) {
        const missingStockColumn =
            error.code === '42703' ||
            error.code === 'PGRST204' ||
            error.message?.toLowerCase().includes('stock');

        if (missingStockColumn) {
            const fallback = await buildQuery(false);
            if (fallback.error) throw new Error('Error al cargar base de datos');
            return {
                data: (fallback.data || []).map((p: any) => ({ ...p, stock: null })),
                count: fallback.count || 0,
                totalPages: Math.ceil((fallback.count || 0) / pageSize),
                missingStockColumn: true,
                stockSummary: null as StockSummary | null,
            };
        }

        throw new Error('Error al cargar base de datos');
    }

    const { data: allStocks } = await supabase
        .from('productos')
        .select('stock');

    let stockSummary: StockSummary | null = null;
    if (allStocks) {
        stockSummary = {
            total: allStocks.length,
            inStock: 0,
            lowStock: 0,
            outOfStock: 0,
        };
        for (const row of allStocks) {
            const qty = Number(row.stock ?? 0);
            if (qty <= 0) stockSummary.outOfStock += 1;
            else if (qty <= LOW_STOCK_THRESHOLD) stockSummary.lowStock += 1;
            else stockSummary.inStock += 1;
        }
    }

    return {
        data: data || [],
        count: count || 0,
        totalPages: Math.ceil((count || 0) / pageSize),
        missingStockColumn: false,
        stockSummary,
    };
}

export const getCategorias = async () => {
    'use cache'
    cacheTag('categories-tag')

    const { data: categorias, error } = await supabase
        .from('categoria')
        .select('id, nombre')
        .order('nombre', { ascending: true });

    if (error) throw new Error('Error al cargar categorias');

    // Siempre agregamos la categoría "Todo" con ID 0 para la navegación
    const categoriasConTodo = [{ id: 0, nombre: "Todo" }, ...(categorias || [])];

    return {
        data: categoriasConTodo
    };
}


export default getProducts

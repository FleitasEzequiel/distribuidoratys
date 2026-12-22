import React, { Suspense } from "react";
import getProducts, { getCategorias } from "@/lib/ProductServices";
import { getOrders } from "@/lib/OrderServices";
import { getCoupons } from "@/lib/CouponServices";
import { AdminInventory } from "@/components/Admin/AdminInventory";
import { AdminFilters } from "@/components/Admin/AdminFilters";
import { AdminOrders } from "@/components/Admin/AdminOrders";
import { AdminCoupons } from "@/components/Admin/AdminCoupons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { PasswordGate } from "@/components/PasswordGate";
import { LogoutButton } from "@/components/LogoutButton";
import { isAuthenticated } from "@/lib/auth";
import { StockFilter } from "@/lib/stock";
import Image from "next/image";
import Link from "next/link";

export default function AdminPage(props: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    return (
        <div className="bg-background dark:bg-slate-900 font-display text-slate-900 dark:text-slate-100 antialiased transition-colors duration-200 min-h-screen">
            <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-background dark:bg-slate-900">
                {/* Header */}
                <header className="sticky top-0 z-50 w-full border-b border-slate-200/60 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-[#101922]/80">
                    <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6 lg:px-12">
                        <Link href="/" className="flex items-center gap-3 group">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#3994ef] text-white overflow-hidden shadow-sm transition-transform group-hover:scale-105">
                                <Image
                                    src="/logo.jpg"
                                    width={100}
                                    height={100}
                                    alt="Logo"
                                />
                            </div>
                            <span className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white group-hover:text-primary transition-colors">
                                Distribuidora T&S
                            </span>
                        </Link>
                        <div className="flex items-center gap-3 sm:gap-4">
                            <Link
                                href="/"
                                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#3994ef] dark:text-slate-400 transition-colors"
                            >
                                <span className="material-symbols-outlined text-[16px]">storefront</span>
                                Ver tienda
                            </Link>
                            <ThemeToggle />
                            <Suspense fallback={null}>
                                <AdminHeaderLogout />
                            </Suspense>
                        </div>
                    </div>
                </header>

                {/* Main Content with Suspense */}
                <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8 lg:px-12">
                    <Suspense
                        fallback={
                            <div className="flex items-center justify-center py-20">
                                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#3994ef]"></div>
                            </div>
                        }
                    >
                        <AdminContent searchParams={props.searchParams} />
                    </Suspense>
                </main>

                {/* Subtle Footer */}
                <footer className="mt-auto py-8 text-center">
                    <p className="text-[11px] uppercase tracking-widest text-slate-400 dark:text-slate-600">
                        © 2026 Distribuidora TyS
                    </p>
                </footer>
            </div>
        </div>
    );
}

async function AdminHeaderLogout() {
    const allowed = await isAuthenticated("admin");
    if (!allowed) return null;
    return <LogoutButton scope="admin" />;
}

async function AdminContent({
    searchParams,
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
    const allowed = await isAuthenticated("admin");

    if (!allowed) {
        return (
            <>
                {/* Fondo visual del panel difuminado detrás de la tarjeta de acceso */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none select-none space-y-6 opacity-40"
                >
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <div
                                key={i}
                                className="h-24 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60"
                            />
                        ))}
                    </div>
                    <div className="h-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60" />
                </div>
                <PasswordGate scope="admin" />
            </>
        );
    }

    const [{ data: categories }, params] = await Promise.all([
        getCategorias(),
        searchParams,
    ]);

    const activeTab =
        params.tab === "pedidos"
            ? "pedidos"
            : params.tab === "cupones"
              ? "cupones"
              : "inventario";
    const page = params.page ? Number(params.page) : 1;

    if (activeTab === "pedidos") {
        const estado = typeof params.estado === "string" ? params.estado : "Todos";
        const q = typeof params.q === "string" ? params.q : "";
        const ordersResult = await getOrders(estado === "Todos" ? undefined : estado, page, q);

        return (
            <>
                <AdminTabs activeTab="pedidos" pendingCount={ordersResult.statusCounts.Pendiente} />
                <AdminOrders
                    initialOrders={ordersResult.data}
                    totalPages={ordersResult.totalPages}
                    currentPage={page}
                    totalCount={ordersResult.count}
                    statusCounts={ordersResult.statusCounts}
                    currentStatus={estado}
                    currentSearch={q}
                    missingTable={ordersResult.missingTable}
                    errorMessage={ordersResult.errorMessage}
                />
            </>
        );
    }

    if (activeTab === "cupones") {
        const [couponsResult, ordersSummary] = await Promise.all([
            getCoupons(),
            getOrders(undefined, 1),
        ]);

        return (
            <>
                <AdminTabs activeTab="cupones" pendingCount={ordersSummary.statusCounts.Pendiente} />
                <AdminCoupons
                    initialCoupons={couponsResult.data}
                    missingTable={couponsResult.missingTable}
                    errorMessage={couponsResult.errorMessage}
                />
            </>
        );
    }

    const category = params.categoria ? Number(params.categoria) : undefined;
    const search = params.search ? String(params.search) : undefined;
    const rawStock = typeof params.stock === "string" ? params.stock : "all";
    const stockFilter: StockFilter =
        rawStock === "in_stock" || rawStock === "low_stock" || rawStock === "out_of_stock"
            ? rawStock
            : "all";

    const [products, ordersSummary] = await Promise.all([
        getProducts(category, page, search, stockFilter),
        getOrders(undefined, 1),
    ]);

    return (
        <>
            <AdminTabs activeTab="inventario" pendingCount={ordersSummary.statusCounts.Pendiente} />
            <AdminFilters categories={categories} />
            <AdminInventory
                initialProducts={products.data || []}
                totalPages={products.totalPages || 1}
                currentPage={page}
                totalCount={products.count || 0}
                categories={categories}
                stockSummary={products.stockSummary}
                missingStockColumn={products.missingStockColumn}
                currentStockFilter={stockFilter}
                currentCategory={category}
                currentSearch={search}
            />
        </>
    );
}

function AdminTabs({
    activeTab,
    pendingCount,
}: {
    activeTab: "inventario" | "pedidos" | "cupones";
    pendingCount: number;
}) {
    return (
        <div className="mb-8 flex items-center gap-2 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
            <Link
                href="/admin"
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${activeTab === "inventario"
                        ? "border-[#3994ef] text-[#3994ef]"
                        : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
            >
                <span className="material-symbols-outlined text-[19px]">inventory_2</span>
                Inventario
            </Link>
            <Link
                href="/admin?tab=pedidos"
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${activeTab === "pedidos"
                        ? "border-[#3994ef] text-[#3994ef]"
                        : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
            >
                <span className="material-symbols-outlined text-[19px]">receipt_long</span>
                Pedidos
                {pendingCount > 0 && (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                        {pendingCount}
                    </span>
                )}
            </Link>
            <Link
                href="/admin?tab=cupones"
                className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${activeTab === "cupones"
                        ? "border-[#3994ef] text-[#3994ef]"
                        : "border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                    }`}
            >
                <span className="material-symbols-outlined text-[19px]">local_offer</span>
                Cupones
            </Link>
        </div>
    );
}

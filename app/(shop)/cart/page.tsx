'use client';

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import { CheckoutModal } from "@/components/CartPage/CheckoutModal";
import { validateCouponCode } from "./actions";
import { formatCouponBenefit } from "@/lib/coupons";


export default function CartPage() {
    const {
        cart,
        updateQuantity,
        updateItemNote,
        removeItem,
        totalItems,
        subtotal,
        discountAmount,
        totalPrice,
        appliedCoupon,
        applyCoupon,
        removeCoupon,
        clearCart,
    } = useCart();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [deliveryMethod, setDeliveryMethod] = useState<'pickup' | 'delivery'>('delivery');
    const [couponInput, setCouponInput] = useState('');
    const [couponError, setCouponError] = useState<string | null>(null);
    const [couponSuccess, setCouponSuccess] = useState<string | null>(null);
    const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);

    const handleApplyCoupon = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!couponInput.trim() || isValidatingCoupon) return;

        setIsValidatingCoupon(true);
        setCouponError(null);
        setCouponSuccess(null);

        try {
            const result = await validateCouponCode(couponInput, subtotal);
            if (result.valid && result.coupon) {
                applyCoupon(result.coupon);
                setCouponInput('');
                setCouponSuccess(result.message);
            } else {
                setCouponError(result.message);
            }
        } catch {
            setCouponError('No pudimos validar el cupón. Intentá nuevamente.');
        } finally {
            setIsValidatingCoupon(false);
        }
    };

    const handleRemoveCoupon = () => {
        removeCoupon();
        setCouponError(null);
        setCouponSuccess(null);
    };

    const belowMinPurchase = Boolean(appliedCoupon?.minPurchase && subtotal < appliedCoupon.minPurchase);

    return (
        <div className="bg-background dark:bg-slate-900 font-manrope text-foreground dark:text-white antialiased min-h-screen flex flex-col relative transition-colors duration-300">

            <CheckoutModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                deliveryMethod={deliveryMethod}
                setDeliveryMethod={setDeliveryMethod}
                cart={cart}
                clearCart={clearCart}
                subtotal={subtotal}
                discountAmount={discountAmount}
                appliedCoupon={appliedCoupon}
                totalPrice={totalPrice}
            />

            <main className={`grow transition-all duration-300 ${(isModalOpen) ? 'blur-[2px] pointer-events-none select-none' : ''}`}>
                <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10">
                    {/* Page Header */}
                    <div className="mb-8">
                        <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-2">Mi Pedido</h2>
                        <p className="text-slate-500 dark:text-slate-400">Revisa tus artículos antes de solicitar la cotización.</p>
                    </div>

                    {cart.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-center">
                            <div className="size-20 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 mb-6 transition-colors">
                                <span className="material-symbols-outlined text-4xl">shopping_cart_off</span>
                            </div>
                            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Tu lista está vacía</h3>
                            <p className="text-slate-500 dark:text-slate-400 mb-8 max-w-sm">Parece que aún no has agregado ningún producto a tu pedido.</p>
                            <Link href="/#catalogo" className="inline-flex items-center justify-center px-8 py-3 text-base font-semibold text-white transition-all duration-200 bg-primary rounded-full hover:bg-primary/90">
                                Explorar Catálogo
                            </Link>
                        </div>
                    ) : (
                        <div className="flex flex-col lg:flex-row gap-10">
                            {/* Left Column: Product List */}
                            <div className="flex-1 space-y-6">
                                {cart.map((item) => (
                                    <div key={item.id} className="group relative flex flex-col gap-4 p-4 rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-100 dark:border-slate-700 hover:border-primary/20 transition-all duration-300">
                                        {/* Remove Button */}
                                        <button
                                            onClick={() => removeItem(item.id)}
                                            aria-label={`Quitar ${item.title}`}
                                            className="absolute top-4 right-4 text-slate-400 hover:text-red-500 transition-colors p-2 rounded-full hover:bg-slate-50 dark:hover:bg-slate-700"
                                        >
                                            <span className="material-symbols-outlined text-xl">close</span>
                                        </button>

                                        <div className="flex flex-col sm:flex-row items-center gap-6">
                                            {/* Image */}
                                            <div className="relative shrink-0 overflow-hidden rounded-xl size-24 bg-slate-50 dark:bg-slate-900">
                                                <Image fill alt={item.title} className="object-cover object-center group-hover:scale-105 transition-transform duration-500" src={`https://xjbifzftvlakgoyrnxrz.supabase.co/storage/v1/object/public/Distribuidora%20TyS/${item.id}.png`} />
                                            </div>

                                            {/* Details */}
                                            <div className="flex-1 min-w-0 w-full sm:w-auto">
                                                <h3 className="text-lg font-bold text-slate-900 dark:text-white truncate mb-0.5 pr-8 sm:pr-0">{item.title}</h3>
                                                <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-1 mb-2">{item.description}</p>
                                                <p className="text-base font-black text-primary">
                                                    ${item.price.toLocaleString('es-AR')}
                                                </p>
                                            </div>

                                            {/* Quantity & Subtotal */}
                                            <div className="flex flex-col items-end gap-3 shrink-0 sm:pr-10 w-full sm:w-auto">
                                                <div className="flex items-center rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1">
                                                    <button
                                                        onClick={() => updateQuantity(item.id, -1)}
                                                        className="size-8 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800 hover:text-primary transition-all shadow-none hover:shadow-sm"
                                                    >
                                                        <span className="material-symbols-outlined text-sm font-bold">remove</span>
                                                    </button>
                                                    <span className="w-10 text-center text-slate-900 dark:text-white font-bold text-sm">
                                                        {item.quantity}
                                                    </span>
                                                    <button
                                                        onClick={() => updateQuantity(item.id, 1)}
                                                        disabled={
                                                            item.stock !== null &&
                                                            item.stock !== undefined &&
                                                            item.stock > 0 &&
                                                            item.quantity >= item.stock
                                                        }
                                                        className="size-8 flex items-center justify-center rounded-lg bg-primary/10 text-primary hover:bg-primary hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-none hover:shadow-sm"
                                                    >
                                                        <span className="material-symbols-outlined text-sm font-bold">add</span>
                                                    </button>
                                                </div>
                                                {item.stock !== null &&
                                                    item.stock !== undefined &&
                                                    item.stock > 0 &&
                                                    item.quantity >= item.stock && (
                                                        <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                                            Máx. disponible: {item.stock} un.
                                                        </p>
                                                    )}
                                                <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
                                                    Subtotal: <span className="text-slate-900 dark:text-white font-bold">${(item.price * item.quantity).toLocaleString('es-AR')}</span>
                                                </p>
                                            </div>
                                        </div>

                                        {/* Nota / aclaración por producto */}
                                        <div className="pt-3 border-t border-slate-100 dark:border-slate-700/70">
                                            <div className="relative flex items-center">
                                                <span className="material-symbols-outlined pointer-events-none absolute left-3 text-[18px] text-slate-400 dark:text-slate-500">
                                                    edit_note
                                                </span>
                                                <input
                                                    type="text"
                                                    maxLength={200}
                                                    value={item.note || ''}
                                                    onChange={(e) => updateItemNote(item.id, e.target.value)}
                                                    placeholder="Agregar nota o aclaración para este producto (ej: color, tamaño, preferencia)..."
                                                    aria-label={`Nota o aclaración para ${item.title}`}
                                                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 py-2 pl-9 pr-8 text-xs sm:text-sm text-slate-800 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-primary focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-primary transition-colors"
                                                />
                                                {item.note && (
                                                    <button
                                                        type="button"
                                                        onClick={() => updateItemNote(item.id, '')}
                                                        aria-label={`Borrar nota de ${item.title}`}
                                                        className="absolute right-2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                                                    >
                                                        <span className="material-symbols-outlined text-[16px]">close</span>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Right Column: Order Summary (Sticky) */}
                            <div className="lg:w-[380px] shrink-0">
                                <div className="sticky top-24 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-6 space-y-6 transition-colors">
                                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                                        <h3 className="text-xl font-bold text-slate-900 dark:text-white">Resumen</h3>
                                        <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                                            {totalItems} artículos
                                        </span>
                                    </div>

                                    <div className="space-y-4 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                                        {cart.map((item) => (
                                            <div key={item.id} className="flex justify-between items-start text-sm">
                                                <div className="flex flex-col min-w-0 pr-4">
                                                    <span className="text-slate-700 dark:text-slate-300 font-medium truncate">{item.title}</span>
                                                    <span className="text-slate-400 dark:text-slate-500 text-xs">x{item.quantity} un.</span>
                                                    {item.note?.trim() && (
                                                        <span className="text-[11px] text-primary/90 dark:text-sky-400 truncate mt-0.5">
                                                            Nota: {item.note.trim()}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="font-bold text-slate-900 dark:text-white shrink-0">
                                                    ${(item.price * item.quantity).toLocaleString('es-AR')}
                                                </span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Código de descuento */}
                                    <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-2.5">
                                        <label
                                            htmlFor="coupon-code"
                                            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                                        >
                                            <span className="material-symbols-outlined text-[16px] text-primary">local_offer</span>
                                            Código de descuento
                                        </label>

                                        {appliedCoupon ? (
                                            <div className="space-y-2">
                                                <div className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 border ${belowMinPurchase ? 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/60' : 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/60'}`}>
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className={`material-symbols-outlined text-lg shrink-0 ${belowMinPurchase ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                                                            {belowMinPurchase ? 'warning' : 'check_circle'}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <p className={`text-xs font-black tracking-wide truncate ${belowMinPurchase ? 'text-amber-800 dark:text-amber-300' : 'text-emerald-800 dark:text-emerald-300'}`}>
                                                                {appliedCoupon.code} · {formatCouponBenefit(appliedCoupon)}
                                                            </p>
                                                            {belowMinPurchase ? (
                                                                <p className="text-[11px] text-amber-700 dark:text-amber-400">
                                                                    Mínimo de compra: ${appliedCoupon.minPurchase?.toLocaleString('es-AR')}
                                                                </p>
                                                            ) : couponSuccess ? (
                                                                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                                                                    {couponSuccess}
                                                                </p>
                                                            ) : null}
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={handleRemoveCoupon}
                                                        aria-label="Quitar cupón"
                                                        className="p-1 rounded-lg text-slate-400 hover:text-red-500 hover:bg-white/60 dark:hover:bg-slate-800/60 transition-colors shrink-0"
                                                    >
                                                        <span className="material-symbols-outlined text-base">close</span>
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <form onSubmit={handleApplyCoupon} className="space-y-2">
                                                <div className="flex gap-2">
                                                    <input
                                                        id="coupon-code"
                                                        type="text"
                                                        value={couponInput}
                                                        onChange={(e) => {
                                                            setCouponInput(e.target.value.toUpperCase());
                                                            if (couponError) setCouponError(null);
                                                        }}
                                                        placeholder="Ingresá tu código"
                                                        disabled={isValidatingCoupon}
                                                        className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold uppercase tracking-wide text-slate-900 dark:text-white placeholder:normal-case placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary transition-colors"
                                                    />
                                                    <button
                                                        type="submit"
                                                        disabled={!couponInput.trim() || isValidatingCoupon}
                                                        className="shrink-0 rounded-xl bg-slate-900 dark:bg-primary px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-slate-800 dark:hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                                    >
                                                        {isValidatingCoupon ? '...' : 'Aplicar'}
                                                    </button>
                                                </div>
                                                {couponError && (
                                                    <p className="flex items-center gap-1 text-xs font-medium text-red-500 dark:text-red-400">
                                                        <span className="material-symbols-outlined text-[15px]">error</span>
                                                        <span>{couponError}</span>
                                                    </p>
                                                )}
                                            </form>
                                        )}
                                    </div>

                                    <div className="pt-4 border-t border-slate-100 dark:border-slate-700 space-y-3">
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-500 dark:text-slate-400 font-medium">Subtotal</span>
                                            <span className="text-slate-900 dark:text-white font-bold">${subtotal.toLocaleString('es-AR')}</span>
                                        </div>
                                        {discountAmount > 0 && appliedCoupon && (
                                            <div className="flex justify-between items-center">
                                                <span className="text-emerald-600 dark:text-emerald-400 font-medium text-sm">
                                                    Descuento ({appliedCoupon.code})
                                                </span>
                                                <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                                                    -${discountAmount.toLocaleString('es-AR')}
                                                </span>
                                            </div>
                                        )}
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-500 dark:text-slate-400 font-medium">Envío</span>
                                            <span className="text-primary font-bold text-xs uppercase tracking-wider">A coordinar</span>
                                        </div>
                                        <div className="flex justify-between items-center pt-3 border-t-2 border-dashed border-slate-100 dark:border-slate-700">
                                            <span className="text-lg font-black text-slate-900 dark:text-white">Total</span>
                                            <div className="flex flex-col items-end">
                                                {discountAmount > 0 && (
                                                    <span className="text-xs font-semibold text-slate-400 line-through">
                                                        ${subtotal.toLocaleString('es-AR')}
                                                    </span>
                                                )}
                                                <span className="text-2xl font-black text-primary">
                                                    ${totalPrice.toLocaleString('es-AR')}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-4 border border-slate-100 dark:border-slate-700 transition-colors">
                                        <div className="flex items-start gap-3">
                                            <span className="material-symbols-outlined text-primary text-xl mt-0.5">info</span>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
                                                Los precios y stock final serán confirmados por nuestro equipo. No se requiere pago inmediato.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="space-y-3 pt-2">
                                        <button
                                            onClick={() => setIsModalOpen(true)}
                                            className="w-full flex items-center justify-center gap-3 rounded-xl bg-primary py-4 px-6 text-sm font-black text-white shadow-lg shadow-primary/20 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
                                        >
                                            <span className="material-symbols-outlined text-lg">chat</span>
                                            FINALIZAR PEDIDO
                                        </button>
                                        <Link href="/#catalogo" className="w-full flex items-center justify-center gap-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 py-3.5 px-6 text-xs font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-800 dark:hover:text-white transition-all duration-200 uppercase tracking-widest">
                                            <span className="material-symbols-outlined text-lg">arrow_back</span>
                                            Seguir Comprando
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}

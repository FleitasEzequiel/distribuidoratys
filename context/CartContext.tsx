'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Coupon, calculateDiscount } from '@/lib/coupons';

export interface CartItem {
    id: number;
    title: string;
    description: string;
    quantity: number;
    price: number;
    stock?: number | null;
    note?: string;
}

interface CartContextType {
    cart: CartItem[];
    addToCart: (product: Omit<CartItem, 'quantity'>) => void;
    updateQuantity: (id: number, delta: number) => void;
    updateItemNote: (id: number, note: string) => void;
    removeItem: (id: number) => void;
    clearCart: () => void;
    appliedCoupon: Coupon | null;
    applyCoupon: (coupon: Coupon) => void;
    removeCoupon: () => void;
    totalItems: number;
    subtotal: number;
    discountAmount: number;
    totalPrice: number;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
    const [cart, setCart] = useState<CartItem[]>([]);
    const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
    const [isInitialized, setIsInitialized] = useState(false);

    // Load cart and coupon from localStorage on mount
    useEffect(() => {
        const savedCart = localStorage.getItem('tonzarCart');
        if (savedCart) {
            try {
                setCart(JSON.parse(savedCart));
            } catch (error) {
                console.error('Error parsing cart from localStorage:', error);
            }
        }
        const savedCoupon = localStorage.getItem('tonzarCoupon');
        if (savedCoupon) {
            try {
                setAppliedCoupon(JSON.parse(savedCoupon));
            } catch (error) {
                console.error('Error parsing coupon from localStorage:', error);
            }
        }
        setIsInitialized(true);
    }, []);

    // Sync cart to localStorage whenever it changes
    useEffect(() => {
        if (!isInitialized) return;

        if (cart.length > 0) {
            localStorage.setItem('tonzarCart', JSON.stringify(cart));
        } else {
            localStorage.removeItem('tonzarCart');
            setAppliedCoupon(null);
            localStorage.removeItem('tonzarCoupon');
        }
    }, [cart, isInitialized]);

    // Sync applied coupon to localStorage
    useEffect(() => {
        if (!isInitialized) return;

        if (appliedCoupon) {
            localStorage.setItem('tonzarCoupon', JSON.stringify(appliedCoupon));
        } else {
            localStorage.removeItem('tonzarCoupon');
        }
    }, [appliedCoupon, isInitialized]);

    const addToCart = useCallback((product: Omit<CartItem, 'quantity'>) => {
        if (product.stock !== null && product.stock !== undefined && product.stock <= 0) {
            return;
        }
        setCart((prevCart) => {
            const existingItem = prevCart.find((item) => item.id === product.id);
            if (existingItem) {
                const maxStock = product.stock ?? existingItem.stock;
                const nextQty =
                    maxStock !== null && maxStock !== undefined && maxStock > 0
                        ? Math.min(maxStock, existingItem.quantity + 1)
                        : existingItem.quantity + 1;
                return prevCart.map((item) =>
                    item.id === product.id
                        ? { ...item, quantity: nextQty, stock: maxStock }
                        : item
                );
            }
            return [...prevCart, { ...product, quantity: 1 }];
        });
    }, []);

    const updateQuantity = useCallback((id: number, delta: number) => {
        setCart((prevCart) =>
            prevCart.map((item) => {
                if (item.id === id) {
                    let newQty = Math.max(1, item.quantity + delta);
                    if (
                        delta > 0 &&
                        item.stock !== null &&
                        item.stock !== undefined &&
                        item.stock > 0
                    ) {
                        newQty = Math.min(item.stock, newQty);
                    }
                    return { ...item, quantity: newQty };
                }
                return item;
            })
        );
    }, []);

    const updateItemNote = useCallback((id: number, note: string) => {
        setCart((prevCart) =>
            prevCart.map((item) =>
                item.id === id ? { ...item, note } : item
            )
        );
    }, []);

    const removeItem = useCallback((id: number) => {
        setCart((prevCart) => prevCart.filter((item) => item.id !== id));
    }, []);

    const clearCart = useCallback(() => {
        setCart([]);
        setAppliedCoupon(null);
    }, []);

    const applyCoupon = useCallback((coupon: Coupon) => {
        setAppliedCoupon(coupon);
    }, []);

    const removeCoupon = useCallback(() => {
        setAppliedCoupon(null);
    }, []);

    const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);
    const subtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
    const discountAmount = calculateDiscount(appliedCoupon, subtotal);
    const totalPrice = Math.max(0, subtotal - discountAmount);

    return (
        <CartContext.Provider
            value={{
                cart,
                addToCart,
                updateQuantity,
                updateItemNote,
                removeItem,
                clearCart,
                appliedCoupon,
                applyCoupon,
                removeCoupon,
                totalItems,
                subtotal,
                discountAmount,
                totalPrice,
            }}
        >
            {children}
        </CartContext.Provider>
    );
}

export function useCart() {
    const context = useContext(CartContext);
    if (context === undefined) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
}

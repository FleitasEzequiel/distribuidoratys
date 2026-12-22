'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { loginWithPassword } from '@/app/auth/actions';
import type { AuthScope } from '@/lib/auth';

interface PasswordGateProps {
    scope: AuthScope;
    title?: string;
    subtitle?: string;
}

export function PasswordGate({ scope, title, subtitle }: PasswordGateProps) {
    const router = useRouter();
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const isAdmin = scope === 'admin';
    const heading = title ?? (isAdmin ? 'Panel de Administración' : 'Acceso a la Tienda');
    const description =
        subtitle ??
        (isAdmin
            ? 'Ingresá la contraseña de administrador para gestionar inventario, pedidos y cupones.'
            : 'Ingresá la contraseña de cliente para ver el catálogo y los precios de Distribuidora TyS.');

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;

        setIsSubmitting(true);
        setError(null);

        try {
            const result = await loginWithPassword(scope, password);
            if (result.success) {
                setPassword('');
                router.refresh();
            } else {
                setError(result.message || 'Contraseña incorrecta.');
                setIsSubmitting(false);
            }
        } catch {
            setError('Error de conexión con el servidor. Intentá nuevamente.');
            setIsSubmitting(false);
        }
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="password-gate-title"
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/65 backdrop-blur-md"
        >
            <div className="w-full max-w-md rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-6 sm:p-8">
                {/* Logo & Badge */}
                <div className="flex flex-col items-center text-center mb-6">
                    <div className="relative mb-4">
                        <div className="size-16 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-md bg-white">
                            <Image
                                src="/logo.jpg"
                                alt="Distribuidora TyS"
                                width={64}
                                height={64}
                                className="h-full w-full object-cover"
                            />
                        </div>
                        <span className="absolute -bottom-1.5 -right-1.5 flex size-7 items-center justify-center rounded-full bg-primary text-white shadow-md ring-2 ring-white dark:ring-slate-900">
                            <span className="material-symbols-outlined text-[15px]">
                                {isAdmin ? 'admin_panel_settings' : 'lock'}
                            </span>
                        </span>
                    </div>

                    <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary mb-2">
                        Distribuidora T&amp;S
                    </span>

                    <h1
                        id="password-gate-title"
                        className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white"
                    >
                        {heading}
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                        {description}
                    </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label
                            htmlFor={`password-input-${scope}`}
                            className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5"
                        >
                            Contraseña
                        </label>
                        <div className="relative">
                            <span className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[19px] text-slate-400 dark:text-slate-500">
                                key
                            </span>
                            <input
                                id={`password-input-${scope}`}
                                type={showPassword ? 'text' : 'password'}
                                autoFocus
                                autoComplete="current-password"
                                required
                                value={password}
                                onChange={(e) => {
                                    setPassword(e.target.value);
                                    if (error) setError(null);
                                }}
                                placeholder="Ingresá tu contraseña"
                                disabled={isSubmitting}
                                className="block w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-3 pl-11 pr-11 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-primary focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
                            >
                                <span className="material-symbols-outlined text-[19px]">
                                    {showPassword ? 'visibility_off' : 'visibility'}
                                </span>
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-800/60 bg-red-50 dark:bg-red-900/20 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300">
                            <span className="material-symbols-outlined text-[17px] shrink-0 mt-0.5">
                                error
                            </span>
                            <span>{error}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isSubmitting || !password.trim()}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3 px-4 text-sm font-bold text-white shadow-lg shadow-primary/20 hover:bg-primary/90 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all"
                    >
                        {isSubmitting ? (
                            <>
                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span>
                                <span>Verificando...</span>
                            </>
                        ) : (
                            <>
                                <span>Ingresar</span>
                                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                            </>
                        )}
                    </button>
                </form>

                {isAdmin && (
                    <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary dark:text-slate-400 transition-colors"
                        >
                            <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                            Volver a la tienda
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}

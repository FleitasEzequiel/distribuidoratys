'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { logoutSession } from '@/app/auth/actions';
import type { AuthScope } from '@/lib/auth';

interface LogoutButtonProps {
    scope: AuthScope;
    label?: string;
    compact?: boolean;
}

export function LogoutButton({ scope, label = 'Salir', compact = false }: LogoutButtonProps) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);

    const handleLogout = async () => {
        if (isLoading) return;
        setIsLoading(true);
        try {
            await logoutSession(scope);
            router.refresh();
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <button
            type="button"
            onClick={handleLogout}
            disabled={isLoading}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className={
                compact
                    ? 'flex items-center justify-center size-10 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-red-500 transition-colors disabled:opacity-50'
                    : 'inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:hover:border-red-900/50 dark:hover:bg-red-900/20 dark:hover:text-red-400 transition-colors disabled:opacity-50'
            }
        >
            <span className="material-symbols-outlined text-[18px]">logout</span>
            {!compact && <span className="hidden sm:inline">{label}</span>}
        </button>
    );
}

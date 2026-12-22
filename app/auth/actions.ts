'use server';

import { revalidatePath } from 'next/cache';
import {
    AuthScope,
    clearSessionCookie,
    createSessionCookie,
    verifyScopePassword,
} from '@/lib/auth';

export interface LoginResult {
    success: boolean;
    message?: string;
}

export async function loginWithPassword(
    scope: AuthScope,
    password: string
): Promise<LoginResult> {
    if (!password || !password.trim()) {
        return {
            success: false,
            message: 'Ingresá la contraseña para continuar.',
        };
    }

    const { ok, configured } = verifyScopePassword(scope, password);

    if (!configured) {
        return {
            success: false,
            message:
                scope === 'admin'
                    ? 'La variable ADMIN_PASSWORD no está configurada en el servidor.'
                    : 'La variable SHOP_PASSWORD no está configurada en el servidor.',
        };
    }

    if (!ok) {
        return {
            success: false,
            message: 'Contraseña incorrecta. Verificá e intentá nuevamente.',
        };
    }

    await createSessionCookie(scope);
    revalidatePath(scope === 'admin' ? '/admin' : '/');
    return { success: true };
}

export async function logoutSession(scope: AuthScope): Promise<{ success: boolean }> {
    await clearSessionCookie(scope);
    revalidatePath(scope === 'admin' ? '/admin' : '/');
    return { success: true };
}

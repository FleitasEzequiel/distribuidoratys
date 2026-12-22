import crypto from 'crypto';
import { cookies } from 'next/headers';

export type AuthScope = 'shop' | 'admin';

const COOKIE_CONFIG: Record<AuthScope, { name: string; maxAgeSeconds: number }> = {
    shop: {
        name: 'tys_shop_session',
        maxAgeSeconds: 60 * 60 * 24 * 7, // 7 días
    },
    admin: {
        name: 'tys_admin_session',
        maxAgeSeconds: 60 * 60 * 12, // 12 horas
    },
};

function getExpectedPassword(scope: AuthScope): string | null {
    const raw =
        scope === 'admin'
            ? process.env.ADMIN_PASSWORD
            : process.env.SHOP_PASSWORD;

    const trimmed = raw?.trim();
    return trimmed ? trimmed : null;
}

function getSigningSecret(scope: AuthScope): string {
    const explicitSecret = process.env.SESSION_SECRET?.trim();
    if (explicitSecret) return explicitSecret;
    // Respaldo determinístico si SESSION_SECRET aún no está definida en el entorno
    const fallbackBase = getExpectedPassword(scope) || 'distribuidora-tys-default-secret';
    return crypto.createHash('sha256').update(`tys-session:${scope}:${fallbackBase}`).digest('hex');
}

function signPayload(payload: string, secret: string): string {
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

function safeEqualStrings(a: string, b: string): boolean {
    const digestA = crypto.createHash('sha256').update(a).digest();
    const digestB = crypto.createHash('sha256').update(b).digest();
    return crypto.timingSafeEqual(digestA, digestB);
}

export function verifyScopePassword(scope: AuthScope, inputPassword: string): {
    ok: boolean;
    configured: boolean;
} {
    const expected = getExpectedPassword(scope);
    if (!expected) {
        return { ok: false, configured: false };
    }
    if (!inputPassword) {
        return { ok: false, configured: true };
    }
    return {
        ok: safeEqualStrings(inputPassword, expected),
        configured: true,
    };
}

function createSignedToken(scope: AuthScope): string {
    const { maxAgeSeconds } = COOKIE_CONFIG[scope];
    const expiresAt = Date.now() + maxAgeSeconds * 1000;
    const payload = `${scope}.${expiresAt}`;
    const signature = signPayload(payload, getSigningSecret(scope));
    return `${payload}.${signature}`;
}

function verifySignedToken(scope: AuthScope, token: string | undefined): boolean {
    if (!token) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;

    const [tokenScope, expiresAtRaw, signature] = parts;
    if (tokenScope !== scope) return false;

    const expiresAt = Number(expiresAtRaw);
    if (isNaN(expiresAt) || expiresAt <= Date.now()) return false;

    const payload = `${tokenScope}.${expiresAtRaw}`;
    const expectedSignature = signPayload(payload, getSigningSecret(scope));

    return safeEqualStrings(signature, expectedSignature);
}

export async function isAuthenticated(scope: AuthScope): Promise<boolean> {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_CONFIG[scope].name)?.value;
    return verifySignedToken(scope, token);
}

export async function createSessionCookie(scope: AuthScope): Promise<void> {
    const cookieStore = await cookies();
    const { name, maxAgeSeconds } = COOKIE_CONFIG[scope];
    const token = createSignedToken(scope);

    cookieStore.set(name, token, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: maxAgeSeconds,
    });
}

export async function clearSessionCookie(scope: AuthScope): Promise<void> {
    const cookieStore = await cookies();
    cookieStore.delete(COOKIE_CONFIG[scope].name);
}

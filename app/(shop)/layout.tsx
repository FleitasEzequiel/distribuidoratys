import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { PasswordGate } from "@/components/PasswordGate";
import { isAuthenticated } from "@/lib/auth";

export default function ShopLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <>
            <Header />
            <Suspense
                fallback={
                    <div className="min-h-screen flex items-center justify-center bg-background dark:bg-slate-900">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
                    </div>
                }
            >
                <ShopAccessGuard>{children}</ShopAccessGuard>
            </Suspense>
            <Footer />
        </>
    );
}

async function ShopAccessGuard({ children }: { children: React.ReactNode }) {
    const allowed = await isAuthenticated("shop");

    if (!allowed) {
        return (
            <>
                {/* Fondo visual de catálogo difuminado detrás de la tarjeta de acceso */}
                <div
                    aria-hidden="true"
                    className="pointer-events-none select-none min-h-screen bg-background dark:bg-slate-900 py-10 px-4 md:px-10"
                >
                    <div className="max-w-[1440px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 opacity-40">
                        {Array.from({ length: 8 }).map((_, i) => (
                            <div
                                key={i}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 p-4 space-y-3"
                            >
                                <div className="aspect-4/3 rounded-xl bg-slate-200 dark:bg-slate-700" />
                                <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-700" />
                                <div className="h-4 w-1/3 rounded bg-primary/30" />
                                <div className="h-9 w-full rounded-xl bg-slate-100 dark:bg-slate-700/70" />
                            </div>
                        ))}
                    </div>
                </div>
                <PasswordGate scope="shop" />
            </>
        );
    }

    return (
        <>
            {children}
            <WhatsAppButton />
        </>
    );
}

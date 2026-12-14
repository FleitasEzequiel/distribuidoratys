import { WHATSAPP_DEFAULT_MESSAGE, WHATSAPP_PHONE } from "@/lib/constants";

export function WhatsAppButton() {
    const whatsappUrl = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(WHATSAPP_DEFAULT_MESSAGE)}`;

    return (
        <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Contactar por WhatsApp"
            title="Escribinos por WhatsApp"
            className="group fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-40 flex items-center gap-2.5 rounded-full bg-[#25D366] p-3.5 sm:px-4 sm:py-3 text-white shadow-lg shadow-[#25D366]/30 hover:bg-[#20bd5a] hover:shadow-xl hover:shadow-[#25D366]/40 hover:scale-105 active:scale-95 focus:outline-none focus:ring-2 focus:ring-[#25D366] focus:ring-offset-2 dark:focus:ring-offset-slate-900 transition-all duration-200"
        >
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 32 32"
                fill="currentColor"
                aria-hidden="true"
                className="size-7 sm:size-6 shrink-0"
            >
                <path d="M16.002 2.667C8.636 2.667 2.667 8.636 2.667 16c0 2.352.615 4.648 1.784 6.672L2.667 29.333l6.84-1.793A13.27 13.27 0 0 0 16.002 29.333c7.365 0 13.332-5.969 13.332-13.333S23.367 2.667 16.002 2.667zm0 24.426c-2.06 0-4.079-.553-5.84-1.6l-.419-.248-4.059 1.064 1.084-3.957-.273-.435a11.05 11.05 0 0 1-1.693-5.917c0-6.113 4.974-11.088 11.2-11.088 2.961 0 5.744 1.153 7.837 3.249a11.018 11.018 0 0 1 3.249 7.84c0 6.113-4.974 11.092-11.086 11.092zm6.08-8.305c-.333-.167-1.972-.973-2.277-1.084-.306-.111-.528-.167-.75.167-.222.333-.861 1.084-1.056 1.307-.194.222-.389.25-.722.083-.333-.167-1.407-.519-2.681-1.655-.991-.884-1.66-1.976-1.854-2.309-.194-.333-.021-.514.146-.68.15-.149.333-.389.5-.584.167-.194.222-.333.333-.556.111-.222.056-.417-.028-.584-.083-.167-.75-1.807-1.028-2.474-.271-.651-.546-.563-.75-.573-.194-.01-.417-.012-.639-.012s-.583.083-.889.417c-.306.333-1.167 1.14-1.167 2.78 0 1.64 1.195 3.225 1.361 3.448.167.222 2.351 3.59 5.696 5.034.796.344 1.417.549 1.901.703.799.254 1.526.218 2.101.132.641-.096 1.972-.806 2.25-1.585.278-.778.278-1.445.194-1.585-.083-.139-.306-.222-.639-.389z" />
            </svg>
            <span className="hidden sm:inline text-sm font-bold tracking-tight pr-0.5">
                WhatsApp
            </span>
        </a>
    );
}

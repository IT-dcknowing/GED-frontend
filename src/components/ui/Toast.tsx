import { CircleAlert, CircleCheck, CircleX, Info, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/*
| Notifications globales (série 2, point 18) : un seul système pour toute l'application, en haut à
| droite de l'écran. Couleur selon la gravité, fermeture automatique après quelques secondes
| (suspendue au survol ou au focus), fermeture manuelle. Utilisable hors d'un composant React
| (gestionnaires globaux des erreurs : notify()).
*/

export type ToastTone = 'success' | 'error' | 'warning' | 'info';
export type ToastInput = { tone: ToastTone; title: string; message?: string };
type ToastItem = ToastInput & { id: number; key: string; version: number };

/** Durée d'affichage : plus longue pour les erreurs, à lire. */
const DURATION_MS: Record<ToastTone, number> = { success: 4500, info: 5000, warning: 6500, error: 8000 };

/** Au-delà, la plus ancienne notification laisse sa place. */
const MAX_VISIBLE = 4;

const TONES: Record<ToastTone, { card: string; text: string; bar: string; icon: ReactNode; label: string }> = {
    error: {
        card: 'bg-danger text-white',
        text: 'text-white/85',
        bar: 'bg-white/45',
        icon: <CircleX aria-hidden="true" className="mt-px size-[18px] shrink-0" />,
        label: 'Erreur',
    },
    warning: {
        card: 'bg-or text-ebene',
        text: 'text-ebene/80',
        bar: 'bg-ebene/35',
        icon: <CircleAlert aria-hidden="true" className="mt-px size-[18px] shrink-0" />,
        label: 'Attention',
    },
    success: {
        card: 'bg-ok text-white',
        text: 'text-white/85',
        bar: 'bg-white/45',
        icon: <CircleCheck aria-hidden="true" className="mt-px size-[18px] shrink-0" />,
        label: 'Succès',
    },
    info: {
        card: 'bg-ebene text-[#f8f1dc]',
        text: 'text-[#cbc2ab]',
        bar: 'bg-or-clair/60',
        icon: <Info aria-hidden="true" className="mt-px size-[18px] shrink-0 text-or-clair" />,
        label: 'Information',
    },
};

type Listener = (toast: ToastInput) => void;
const listeners = new Set<Listener>();

/** Affiche une notification (depuis un composant ou un gestionnaire global). */
export function notify(toast: ToastInput): void {
    listeners.forEach((listener) => listener(toast));
}

/** Notifications dans un composant : même fonction que notify(). */
export function useToast(): (toast: ToastInput) => void {
    return notify;
}

function ToastCard({ item, onClose }: { item: ToastItem; onClose: (id: number) => void }) {
    const tone = TONES[item.tone];
    const duration = DURATION_MS[item.tone];
    const [paused, setPaused] = useState(false);
    const remaining = useRef(duration);
    const version = useRef(item.version);

    useEffect(() => {
        // Notification identique reçue de nouveau : le délai repart de zéro.
        if (version.current !== item.version) {
            version.current = item.version;
            remaining.current = duration;
        }
        if (paused) return;
        const startedAt = Date.now();
        const timer = setTimeout(() => onClose(item.id), remaining.current);

        return () => {
            clearTimeout(timer);
            remaining.current = Math.max(800, remaining.current - (Date.now() - startedAt));
        };
    }, [paused, item.id, item.version, duration, onClose]);

    return (
        <div
            role={item.tone === 'error' || item.tone === 'warning' ? 'alert' : 'status'}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className={`toast-enter pointer-events-auto relative flex items-start gap-[11px] overflow-hidden rounded-[12px] px-3.5 py-3 shadow-[0_18px_40px_-16px_rgba(26,26,26,0.45)] ${tone.card}`}
        >
            {tone.icon}
            <div className="min-w-0 flex-1">
                <p className="text-[13px] leading-snug font-bold">
                    <span className="sr-only">{tone.label} : </span>
                    {item.title}
                </p>
                {item.message && <p className={`mt-0.5 text-xs leading-snug break-words ${tone.text}`}>{item.message}</p>}
            </div>
            <button
                type="button"
                onClick={() => onClose(item.id)}
                aria-label="Fermer la notification"
                className="-mt-0.5 -mr-1 inline-flex size-6 shrink-0 items-center justify-center rounded-md opacity-80 hover:bg-black/10 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-current"
            >
                <X aria-hidden="true" className="size-3.5" />
            </button>
            <span
                key={item.version}
                aria-hidden="true"
                className={`toast-progress absolute bottom-0 left-0 h-[3px] w-full origin-left ${tone.bar}`}
                style={{ animationDuration: `${duration}ms`, animationPlayState: paused ? 'paused' : 'running' }}
            />
        </div>
    );
}

/**
 * Zone des notifications (maquette : #toast-root) : en haut à droite, sous l'en-tête, sans couvrir
 * le contenu principal (colonne étroite, au plus quatre notifications).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
    const [items, setItems] = useState<ToastItem[]>([]);
    const nextId = useRef(1);

    const dismiss = useCallback((id: number) => setItems((current) => current.filter((item) => item.id !== id)), []);

    // Abonnement avant les effets des écrans enfants : une notification émise à leur ouverture est reçue.
    useLayoutEffect(() => {
        const listener: Listener = (toast) => {
            const key = `${toast.tone}|${toast.message ?? toast.title}`;
            setItems((current) => {
                const same = current.find((item) => item.key === key);
                // Même message déjà affiché (erreur signalée par l'écran et par le gestionnaire global) :
                // une seule notification, avec le titre le plus récent, et le délai relancé.
                if (same) return current.map((item) => (item === same ? { ...item, ...toast, version: item.version + 1 } : item));

                return [...current, { ...toast, key, id: nextId.current++, version: 0 }].slice(-MAX_VISIBLE);
            });
        };
        listeners.add(listener);

        return () => {
            listeners.delete(listener);
        };
    }, []);

    return (
        <>
            {children}
            <div
                aria-live="polite"
                aria-label="Messages de l’application"
                className="pointer-events-none fixed top-[70px] right-4 z-[200] flex w-[360px] max-w-[calc(100vw-2rem)] flex-col gap-2.5"
            >
                {items.map((item) => (
                    <ToastCard key={item.id} item={item} onClose={dismiss} />
                ))}
            </div>
        </>
    );
}

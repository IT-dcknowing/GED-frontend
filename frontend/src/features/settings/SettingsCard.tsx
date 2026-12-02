import { Lock, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

/** Carte d'une section des Paramètres (maquette : .card .card-head). */
export function SettingsCard({
    icon: Icon,
    title,
    readOnly = false,
    aside,
    wide = false,
    children,
}: {
    icon: LucideIcon;
    title: string;
    readOnly?: boolean;
    aside?: ReactNode;
    wide?: boolean;
    children: ReactNode;
}) {
    return (
        <section
            aria-label={title}
            className={`rounded-xl border border-line-soft bg-white shadow-[0_1px_2px_rgba(26,26,26,0.05),0_2px_8px_-4px_rgba(26,26,26,0.08)] ${wide ? 'lg:col-span-2' : ''}`}
        >
            <div className="flex flex-wrap items-center gap-2 border-b border-line-soft px-4 py-3.5">
                <Icon aria-hidden="true" className="size-4 text-or-brun" />
                <h2 className="mr-auto text-[14.5px] font-bold">{title}</h2>
                {readOnly && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#f1ede2] px-2 py-0.5 text-[11.5px] font-semibold text-[#5f5949]">
                        <Lock aria-hidden="true" className="size-3" /> Lecture seule
                    </span>
                )}
                {aside}
            </div>
            <div className="p-4">{children}</div>
        </section>
    );
}

/** Ligne de réglage (maquette : .set-row) : libellé, explication, contrôle à droite. */
export function SettingRow({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
    return (
        <div className="flex items-center justify-between gap-3 border-b border-line-soft py-2.5 last:border-b-0">
            <span className="min-w-0">
                <b className="block text-[13px] font-semibold text-ink">{title}</b>
                {hint && <span className="block text-[11.5px] text-ink-3">{hint}</span>}
            </span>
            {children}
        </div>
    );
}

export function LockedNote({ children = 'Toujours active' }: { children?: ReactNode }) {
    return (
        <span className="inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-ink-3">
            <Lock aria-hidden="true" className="size-3" /> {children}
        </span>
    );
}

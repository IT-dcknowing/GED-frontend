import { useState } from 'react';

import { APP_ICON_URL } from '@/lib/platform';

type BrandMarkProps = {
    size?: 'md' | 'lg';
    /** Logo de la compagnie (étape C) ; à défaut, le monogramme de la maquette. */
    logoUrl?: string | null;
    /** Lettres du monogramme (2 au plus), si l'icône officielle ne peut pas s'afficher. */
    initials?: string;
};

/**
 * Marque de la maquette (« logo-mark ») : logo de la compagnie quand il existe, sinon l'icône
 * officielle de la GED (09/12/2026), et le monogramme sur dégradé or en dernier recours.
 */
export function BrandMark({ size = 'md', logoUrl = null, initials = 'GE' }: BrandMarkProps) {
    const [failed, setFailed] = useState<string | null>(null);
    const box = size === 'lg' ? 'size-[46px] rounded-[13px] text-[17px]' : 'size-[38px] rounded-[10px] text-[15px]';

    if (logoUrl && failed !== logoUrl) {
        return (
            <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white p-1 shadow-[inset_0_0_0_1px_rgba(26,26,26,0.15)] ${box}`}>
                <img src={logoUrl} alt="" className="max-h-full max-w-full object-contain" onError={() => setFailed(logoUrl)} />
            </span>
        );
    }

    if (failed !== APP_ICON_URL) {
        return (
            <span aria-hidden="true" className={`inline-flex shrink-0 overflow-hidden shadow-[0_4px_12px_-4px_rgba(201,162,39,0.45)] ${box}`}>
                <img src={APP_ICON_URL} alt="" className="size-full object-cover" onError={() => setFailed(APP_ICON_URL)} />
            </span>
        );
    }

    return (
        <span
            aria-hidden="true"
            className={`inline-flex shrink-0 items-center justify-center bg-linear-135 from-or to-or-clair font-display font-extrabold tracking-[0.5px] text-ebene shadow-[inset_0_0_0_1px_rgba(26,26,26,0.25),0_4px_12px_-4px_rgba(201,162,39,0.55)] ${box}`}
        >
            {initials.slice(0, 2).toUpperCase()}
        </span>
    );
}

/** Deux lettres pour le monogramme : initiales des deux premiers mots du nom. */
export function brandInitials(name: string | null | undefined): string {
    if (!name) return 'GE';
    const words = name.replace(/[^\p{L}\p{N}\s-]/gu, ' ').split(/[\s-]+/).filter(Boolean);

    return ((words[0]?.charAt(0) ?? '') + (words[1]?.charAt(0) ?? words[0]?.charAt(1) ?? '')).toUpperCase() || 'GE';
}

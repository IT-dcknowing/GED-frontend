import { useState } from 'react';

import { initials } from '@/lib/format';

type AvatarProps = {
    name: string;
    /** Photo de profil servie par l'API ; les initiales s'affichent à défaut ou si elle ne charge pas. */
    photoUrl?: string | null;
    /** Côté en pixels (30 dans l'en-tête, 96 sur la page du profil). */
    size?: number;
    className?: string;
};

/** Avatar d'un compte (08/12/2026) : photo de profil, ou initiales sur fond sable. */
export function Avatar({ name, photoUrl, size = 30, className = '' }: AvatarProps) {
    const [failed, setFailed] = useState<string | null>(null);
    const showPhoto = !!photoUrl && failed !== photoUrl;
    const radius = Math.round(size * 0.3);

    return (
        <span
            aria-hidden="true"
            style={{ width: size, height: size, borderRadius: radius, fontSize: Math.max(11, Math.round(size * 0.36)) }}
            className={`inline-flex shrink-0 items-center justify-center overflow-hidden border border-or-brun/35 bg-linear-135 from-sable to-contour font-bold tracking-[0.4px] text-ebene ${className}`}
        >
            {showPhoto ? (
                <img src={photoUrl} alt="" width={size} height={size} decoding="async" className="size-full object-cover" onError={() => setFailed(photoUrl)} />
            ) : (
                initials(name)
            )}
        </span>
    );
}

import { Navigate } from 'react-router';

import type { CurrentUser } from '@/api/auth';
import { useCurrentUser } from '@/features/auth/useAuth';
import { PermanentFoldersPage } from '@/features/permanent/PermanentFoldersPage';

/** Comme la maquette : comptes de compagnie, sauf les profils nominatifs (Stagiaire, Auditeur). */
export const canSeePermanentFolders = (user: CurrentUser | null | undefined) =>
    Boolean(user?.company) && user?.role?.scope !== 'nominatif' && !['stagiaire', 'auditeur'].includes(user?.role?.key ?? '');

export function Component() {
    const { data: user } = useCurrentUser();

    if (user && !canSeePermanentFolders(user)) return <Navigate to="/acces-refuse" replace />;

    return <PermanentFoldersPage />;
}

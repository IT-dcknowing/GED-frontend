import { Navigate } from 'react-router';

import { hasPermission, useCurrentUser } from '@/features/auth/useAuth';
import { ArchivesPage } from '@/features/archives/ArchivesPage';

export const ARCHIVE_PERMISSIONS = ['archives.propose', 'archives.confirm', 'archives.reopen'];

/** Archives, chargées à la demande : comptes de compagnie avec un droit d'archivage (contrôlé aussi par l'API). */
export function Component() {
    const { data: user } = useCurrentUser();

    if (user && (!user.company || !ARCHIVE_PERMISSIONS.some((p) => hasPermission(user, p)))) {
        return <Navigate to="/acces-refuse" replace />;
    }

    return <ArchivesPage />;
}

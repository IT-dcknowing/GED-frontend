import { Navigate } from 'react-router';

import { useCurrentUser } from '@/features/auth/useAuth';
import { SearchPage } from '@/features/search/SearchPage';

/** Recherche documentaire (série 2, point 20), chargée à la demande. Comptes d'organisation seulement. */
export function Component() {
    const { data: user } = useCurrentUser();

    if (user && !user.company) return <Navigate to="/acces-refuse" replace />;

    return <SearchPage />;
}

import { Navigate } from 'react-router';

import { useCurrentUser } from '@/features/auth/useAuth';
import { ValidationsPage } from '@/features/validations/ValidationsPage';

/** Validations, chargées à la demande. Comptes de compagnie seulement (contrôlé aussi par l'API). */
export function Component() {
    const { data: user } = useCurrentUser();

    if (user && !user.company) return <Navigate to="/acces-refuse" replace />;

    return <ValidationsPage />;
}

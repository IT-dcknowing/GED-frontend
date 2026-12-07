import { Navigate } from 'react-router';

import { useCurrentUser } from '@/features/auth/useAuth';
import { SharedPage } from '@/features/shares/SharedPage';

/** Documents partagés avec moi, chargés à la demande. Comptes d'organisation seulement. */
export function Component() {
    const { data: user } = useCurrentUser();

    if (user && !user.company) return <Navigate to="/acces-refuse" replace />;

    return <SharedPage />;
}
